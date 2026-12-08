import type { Request, Response } from 'express';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const ALLOWED_HOST_SUFFIXES = [
  'sansad.in',
  'eci.gov.in',
  'gov.in',
  'nic.in',
  'prsindia.org',
];

const BLOCKED_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '169.254.169.254']);

interface CachedImage {
  contentType: string;
  buffer: Buffer;
  fetchedAt: number;
}

const IMAGE_CACHE = new Map<string, CachedImage>();
const MAX_CACHE_ITEMS = 450;
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

function isAllowedOfficialUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || BLOCKED_HOSTS.has(host)) return null;
    // Reject literal private IPv4/IPv6 addresses
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) return null;

    const allowed = ALLOWED_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
    return allowed ? parsed : null;
  } catch {
    return null;
  }
}

async function fetchImageBytes(targetUrl: URL): Promise<CachedImage | null> {
  const urlStr = targetUrl.toString();
  const referer = targetUrl.hostname.endsWith('sansad.in')
    ? 'https://sansad.in/'
    : `${targetUrl.origin}/`;

  // Primary attempt via native fetch
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch(urlStr, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Referer: referer,
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });
    clearTimeout(timer);

    if (resp.ok) {
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (ct.startsWith('image/')) {
        const arr = await resp.arrayBuffer();
        const buf = Buffer.from(arr);
        if (buf.length > 64 && buf.length < 5 * 1024 * 1024) {
          return { contentType: ct.split(';')[0], buffer: buf, fetchedAt: Date.now() };
        }
      }
    }
  } catch {
    // Fallback to curl below for servers with Node undici content-length quirks
  }

  // Fallback via curl (safe execFile without shell interpolation)
  try {
    const { stdout } = await execFileAsync(
      'curl',
      [
        '-sL',
        '--max-time',
        '7',
        '--max-filesize',
        '5242880',
        '-w',
        '\n__MIME__:%{content_type}\n__CODE__:%{http_code}',
        '-H',
        `Referer: ${referer}`,
        '-H',
        'Accept: image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        '-A',
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
        urlStr,
      ],
      { encoding: 'buffer', maxBuffer: 6 * 1024 * 1024 }
    );

    const marker = Buffer.from('\n__MIME__:');
    const idx = stdout.lastIndexOf(marker);
    if (idx > 64) {
      const imgBuf = stdout.subarray(0, idx);
      const trailer = stdout.subarray(idx).toString('utf8');
      const mimeMatch = trailer.match(/__MIME__:([^\n]+)/);
      const codeMatch = trailer.match(/__CODE__:(\d+)/);
      const status = codeMatch ? Number(codeMatch[1]) : 0;
      const mime = (mimeMatch ? mimeMatch[1] : '').trim().toLowerCase();
      if (status >= 200 && status < 300 && mime.startsWith('image/')) {
        return { contentType: mime.split(';')[0], buffer: imgBuf, fetchedAt: Date.now() };
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function handleOfficialPhotoProxy(req: Request, res: Response) {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  const parsed = isAllowedOfficialUrl(rawUrl);

  if (!parsed) {
    res.status(400).json({ error: 'Invalid or non-allowlisted official photo URL' });
    return;
  }

  const cacheKey = parsed.toString();
  const cached = IMAGE_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=21600');
    res.setHeader('X-Photo-Source-Host', parsed.hostname);
    res.send(cached.buffer);
    return;
  }

  const fetched = await fetchImageBytes(parsed);
  if (!fetched) {
    res.status(404).json({ error: 'Official portrait unavailable' });
    return;
  }

  if (IMAGE_CACHE.size >= MAX_CACHE_ITEMS) {
    const oldestKey = IMAGE_CACHE.keys().next().value;
    if (oldestKey) IMAGE_CACHE.delete(oldestKey);
  }
  IMAGE_CACHE.set(cacheKey, fetched);

  res.setHeader('Content-Type', fetched.contentType);
  res.setHeader('Cache-Control', 'public, max-age=21600');
  res.setHeader('X-Photo-Source-Host', parsed.hostname);
  res.send(fetched.buffer);
}

export function buildProxiedPhotoUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  const parsed = isAllowedOfficialUrl(rawUrl.trim());
  if (!parsed) return null;
  return `/api/v1/media/photo?url=${encodeURIComponent(parsed.toString())}`;
}
