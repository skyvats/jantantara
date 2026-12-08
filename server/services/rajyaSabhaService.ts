import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import type {
  RajyaSabhaMemberDetail,
  RajyaSabhaMemberSummary,
  SansadPartySummary,
} from '../../src/types/domain.js';
import { buildProxiedPhotoUrl } from './photoProxy.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RawRsRecord {
  mpsno: number;
  name?: string;
  gender?: string;
  party?: string;
  state?: string;
  partyCode?: string;
  emailID?: string;
  imageUrl?: string;
  localAdd?: string;
  permanentAdd?: string;
  localTele?: string;
  permanentTele?: string;
  age?: number | null;
  dob?: string | null;
  term?: string | null;
  termCount?: number | null;
  status?: string | null;
  notificationDate?: string | null;
  expirationDate?: string | null;
  currentMinister?: boolean;
  initial?: string | null;
  hname?: string | null;
}

let cachedRsMembers: RajyaSabhaMemberSummary[] | null = null;
let lastRsFetchAt = 0;
const CACHE_TTL_MS = 1000 * 60 * 30;
const positionCache = new Map<number, { data: { period: string; position: string }[]; fetchedAt: number }>();

function decodeObfuscatedEmail(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/\[dot\]/gi, '.')
    .replace(/\[at\]/gi, '@')
    .replace(/\s+/g, '')
    .trim();
  return cleaned.includes('@') ? cleaned : null;
}

function normalizeRecord(r: RawRsRecord): RajyaSabhaMemberSummary {
  const cleanName = (r.name || `MP #${r.mpsno}`).replace(/\s+/g, ' ').trim();
  const cleanState = (r.state || 'India').replace(/\s+/g, ' ').trim();
  const rawPhoto = r.imageUrl && r.imageUrl.trim() ? r.imageUrl.trim() : null;
  return {
    mpsno: r.mpsno,
    name: cleanName,
    hindiName: r.hname?.trim() || null,
    initial: r.initial?.trim() || '',
    gender: r.gender?.trim() || 'Not Available',
    party: (r.party || 'Independent').replace(/\s+/g, ' ').trim(),
    partyCode: (r.partyCode || 'IND').trim(),
    state: cleanState === 'Keralam' ? 'Kerala' : cleanState,
    email: decodeObfuscatedEmail(r.emailID),
    originalPhotoUrl: rawPhoto,
    photoUrl: buildProxiedPhotoUrl(rawPhoto),
    localAddress: r.localAdd ? r.localAdd.replace(/\s+/g, ' ').trim() : null,
    permanentAddress: r.permanentAdd ? r.permanentAdd.replace(/\s+/g, ' ').trim() : null,
    localPhone: r.localTele ? r.localTele.replace(/\s+/g, ' ').trim() : null,
    permanentPhone: r.permanentTele ? r.permanentTele.replace(/\s+/g, ' ').trim() : null,
    age: typeof r.age === 'number' ? r.age : null,
    dob: r.dob?.trim() || null,
    term: r.term?.trim() || null,
    termCount: typeof r.termCount === 'number' ? r.termCount : null,
    status: r.status?.trim() || 'Sitting',
    notificationDate: r.notificationDate?.trim() || null,
    expirationDate: r.expirationDate?.trim() || null,
    currentMinister: Boolean(r.currentMinister),
    officialProfileUrl: `https://sansad.in/rs/members/biographyM/${r.mpsno}`,
  };
}

function loadSnapshotRsMembers(): RajyaSabhaMemberSummary[] {
  const snapPath = path.resolve(__dirname, '../data/sansad_rs_snapshot.json');
  const raw = JSON.parse(fs.readFileSync(snapPath, 'utf8')) as { records?: RawRsRecord[] };
  return (raw.records ?? []).map(normalizeRecord);
}

export async function getRajyaSabhaMembers(): Promise<{
  members: RajyaSabhaMemberSummary[];
  source: 'live-sansad-rs-api' | 'cached-snapshot';
}> {
  const now = Date.now();
  if (cachedRsMembers && now - lastRsFetchAt < CACHE_TTL_MS) {
    return { members: cachedRsMembers, source: 'live-sansad-rs-api' };
  }

  try {
    const { stdout } = await execFileAsync(
      'curl',
      [
        '-sLk',
        '--max-time',
        '6',
        'https://sansad.in/api_rs/member/sitting-members?state=&party=&page=1&size=500&search=&locale=en&mpFlag=1&expMonth=&expYear=',
      ],
      { maxBuffer: 4 * 1024 * 1024 }
    );
    const json = JSON.parse(stdout) as { records?: RawRsRecord[] };
    if (Array.isArray(json.records) && json.records.length > 50) {
      cachedRsMembers = json.records.map(normalizeRecord);
      lastRsFetchAt = now;
      return { members: cachedRsMembers, source: 'live-sansad-rs-api' };
    }
  } catch {
    // Graceful fallback to verified snapshot
  }

  if (!cachedRsMembers) {
    cachedRsMembers = loadSnapshotRsMembers();
  }
  return { members: cachedRsMembers, source: 'cached-snapshot' };
}

export async function getRajyaSabhaParties(): Promise<SansadPartySummary[]> {
  const { members } = await getRajyaSabhaMembers();
  const map = new Map<string, SansadPartySummary>();
  for (const m of members) {
    const code = m.partyCode || 'IND';
    const existing = map.get(code);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(code, { partySname: code, partyFname: m.party, count: 1 });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export async function getRajyaSabhaMemberDetail(
  mpsno: number
): Promise<RajyaSabhaMemberDetail | null> {
  const { members } = await getRajyaSabhaMembers();
  const summary = members.find((m) => m.mpsno === mpsno);
  if (!summary) return null;

  let positions: { period: string; position: string }[] = [];
  const cached = positionCache.get(mpsno);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    positions = cached.data;
  } else {
    try {
      const { stdout } = await execFileAsync(
        'curl',
        [
          '-sLk',
          '--max-time',
          '5',
          `https://sansad.in/api_rs/member/position-held?mpCode=${mpsno}&locale=en`,
        ],
        { maxBuffer: 1024 * 1024 }
      );
      const parsed = JSON.parse(stdout) as Array<{ period?: string; position?: string }>;
      if (Array.isArray(parsed)) {
        positions = parsed
          .filter((p) => p.position)
          .map((p) => ({
            period: (p.period || 'Not Available').trim(),
            position: (p.position || '').trim(),
          }));
        positionCache.set(mpsno, { data: positions, fetchedAt: Date.now() });
      }
    } catch {
      positions = [];
    }
  }

  return {
    summary,
    positionsHeld: positions,
    officialDebatesUrl: `https://sansad.in/rs/debates`,
    officialQuestionsUrl: `https://sansad.in/rs/questions`,
  };
}
