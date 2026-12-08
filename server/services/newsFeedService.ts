import type {
  CivicNewsItem,
  NewsFeedCategory,
  OfficialSocialChannel,
  PoliticalReactionItem,
  SourceIngestionLogRecord,
  TrendingTopicRecord,
} from '../../src/types/domain.js';
import { STATES_AND_UTS } from '../data/indiaData.js';
import { getSansadMembers } from './sansadService.js';

interface CachedNewsEntry {
  fetchedAt: number;
  items: CivicNewsItem[];
}

interface ParsedNewsCandidate {
  item: CivicNewsItem;
  publishedTs: number;
  dedupeKey: string;
}

const NEWS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const PRIMARY_MAX_AGE_DAYS = 21;
const EXTENDED_MAX_AGE_DAYS = 35;
const newsCache = new Map<string, CachedNewsEntry>();

interface PublisherFeedConfig {
  id: string;
  name: string;
  domain: string;
  url: string;
  defaultCategory: Exclude<NewsFeedCategory, 'all'>;
}

const PUBLISHER_FEEDS: PublisherFeedConfig[] = [
  {
    id: 'pub-hindu-nat',
    name: 'The Hindu · National',
    domain: 'thehindu.com',
    url: 'https://www.thehindu.com/news/national/feeder/default.rss',
    defaultCategory: 'parliament',
  },
  {
    id: 'pub-hindu-st',
    name: 'The Hindu · States',
    domain: 'thehindu.com',
    url: 'https://www.thehindu.com/news/states/feeder/default.rss',
    defaultCategory: 'state',
  },
  {
    id: 'pub-ht-india',
    name: 'Hindustan Times · India',
    domain: 'hindustantimes.com',
    url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',
    defaultCategory: 'policy',
  },
  {
    id: 'pub-toi-india',
    name: 'Times of India · India',
    domain: 'timesofindia.indiatimes.com',
    url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms',
    defaultCategory: 'elections',
  },
];

const ingestionHealth = new Map<string, SourceIngestionLogRecord>();

export const OFFICIAL_SOCIAL_CHANNELS: OfficialSocialChannel[] = [
  {
    id: 'soc-eci',
    entityName: 'Election Commission of India',
    role: 'Constitutional Poll Body · Rolls & SIR',
    xHandle: '@ECISVEEP',
    xUrl: 'https://x.com/ECISVEEP',
    instagramHandle: '@ecisveep',
    instagramUrl: 'https://www.instagram.com/ecisveep/',
    officialPortalUrl: 'https://www.eci.gov.in/',
    category: 'ECI',
    verifiedOfficial: true,
  },
  {
    id: 'soc-eci-spokes',
    entityName: 'Spokesperson ECI',
    role: 'Official ECI Announcements & Press Notes',
    xHandle: '@SpokespersonECI',
    xUrl: 'https://x.com/SpokespersonECI',
    instagramHandle: null,
    instagramUrl: null,
    officialPortalUrl: 'https://www.eci.gov.in/press-releases',
    category: 'ECI',
    verifiedOfficial: true,
  },
  {
    id: 'soc-sansad-tv',
    entityName: 'Sansad TV · Parliament of India',
    role: 'Live Lok Sabha & Rajya Sabha Proceedings',
    xHandle: '@sansad_tv',
    xUrl: 'https://x.com/sansad_tv',
    instagramHandle: '@sansadtv',
    instagramUrl: 'https://www.instagram.com/sansadtv/',
    officialPortalUrl: 'https://sansad.in/',
    category: 'Parliament',
    verifiedOfficial: true,
  },
  {
    id: 'soc-loksabha',
    entityName: 'Lok Sabha Secretariat',
    role: '18th Lok Sabha Bills, Questions & Bulletins',
    xHandle: '@LokSabhaSectt',
    xUrl: 'https://x.com/LokSabhaSectt',
    instagramHandle: null,
    instagramUrl: null,
    officialPortalUrl: 'https://sansad.in/ls',
    category: 'Parliament',
    verifiedOfficial: true,
  },
  {
    id: 'soc-pib',
    entityName: 'Press Information Bureau',
    role: 'Union Cabinet Decisions & Gazettes',
    xHandle: '@PIB_India',
    xUrl: 'https://x.com/PIB_India',
    instagramHandle: '@pibindia',
    instagramUrl: 'https://www.instagram.com/pibindia/',
    officialPortalUrl: 'https://pib.gov.in/',
    category: 'Civic Media',
    verifiedOfficial: true,
  },
  {
    id: 'soc-prs',
    entityName: 'PRS Legislative Research',
    role: 'Bills, MP Track & Assembly Attendance',
    xHandle: '@PRSLegislative',
    xUrl: 'https://x.com/PRSLegislative',
    instagramHandle: '@prslegislative',
    instagramUrl: 'https://www.instagram.com/prslegislative/',
    officialPortalUrl: 'https://prsindia.org/',
    category: 'Civic Media',
    verifiedOfficial: true,
  },
];

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripTags(input: string): string {
  return decodeHtmlEntities(input)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatRelativeTime(ts: number): string {
  if (!Number.isFinite(ts)) return 'Recent';
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays <= 14) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? m[1].trim() : '';
}

function sanitizeImageUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const cleaned = decodeHtmlEntities(rawUrl).trim();
  if (!/^https:\/\//i.test(cleaned)) return null;
  const lower = cleaned.toLowerCase();
  if (
    lower.includes('pixel') ||
    lower.includes('1x1') ||
    lower.includes('spacer') ||
    lower.includes('favicon') ||
    lower.includes('googleusercontent.com/s2') ||
    lower.includes('scorecardresearch')
  ) {
    return null;
  }
  return cleaned;
}

function extractThumbnailUrl(rawItemBlock: string): string | null {
  // 1. media:content url="..."
  const mediaContentMatch = rawItemBlock.match(/<media:content[^>]+url=["']([^"']+)["']/i);
  if (mediaContentMatch) {
    const valid = sanitizeImageUrl(mediaContentMatch[1]);
    if (valid) return valid;
  }

  // 2. media:thumbnail url="..."
  const mediaThumbMatch = rawItemBlock.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i);
  if (mediaThumbMatch) {
    const valid = sanitizeImageUrl(mediaThumbMatch[1]);
    if (valid) return valid;
  }

  // 3. enclosure url="..." type="image/..."
  const enclosureMatch = rawItemBlock.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\//i)
    ?? rawItemBlock.match(/<enclosure[^>]+type=["']image\/[^"']+["'][^>]*url=["']([^"']+)["']/i);
  if (enclosureMatch) {
    const valid = sanitizeImageUrl(enclosureMatch[1]);
    if (valid) return valid;
  }

  // 4. <img src="..."> inside description or content:encoded
  const decodedBlock = decodeHtmlEntities(rawItemBlock);
  const imgMatch = decodedBlock.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch) {
    const valid = sanitizeImageUrl(imgMatch[1]);
    if (valid) return valid;
  }

  return null;
}

function inferDomain(link: string, fallback = 'news.google.com'): string {
  try {
    return new URL(link).hostname.replace(/^www\./i, '');
  } catch {
    return fallback;
  }
}

function isBoilerplateHeadline(title: string): boolean {
  const lower = title.toLowerCase();
  return (
    (lower.includes('latest news') && lower.includes('bollywood') && lower.includes('cricket')) ||
    lower === 'news' ||
    (lower.startsWith('live updates:') && lower.length < 25)
  );
}

const CIVIC_KEYWORDS = [
  'parliament', 'lok sabha', 'rajya sabha', 'sansad', 'election', 'eci', 'voter', 'sir',
  'delimitation', 'bill', 'assembly', 'vidhan sabha', 'mla', 'mp', 'supreme court',
  'high court', 'constitution', 'cabinet', 'minister', 'chief minister', 'governor',
  'pm modi', 'modi', 'rahul gandhi', 'congress', 'bjp', 'tmc', 'aitc', 'dmk', 'jmm',
  'rjd', 'aap', 'sp', 'municipal', 'panchayat', 'poll', 'voting', 'ballot', 'commission',
  'policy', 'governance', 'amendment', 'tribunal', 'census', 'tripura', 'jharkhand',
  'bengal', 'kerala', 'tamil nadu', 'assam', 'bihar', 'ladakh', 'maharashtra', 'delhi',
];

const NON_CIVIC_EXCLUDE = [
  'cricket', 'ipl', 't20', 'odi', 'box office', 'bollywood', 'actress', 'trailer',
  'horoscope', 'zodiac', 'sensex', 'nifty', 'recipe', 'smartphone', 'iphone',
];

function isCivicArticle(title: string, summary: string): boolean {
  const text = `${title} ${summary}`.toLowerCase();
  if (NON_CIVIC_EXCLUDE.some((bad) => text.includes(bad)) && !text.includes('parliament') && !text.includes('court')) {
    return false;
  }
  return CIVIC_KEYWORDS.some((kw) => text.includes(kw));
}

function classifyCivicCategory(
  title: string,
  summary: string,
  fallbackCategory: Exclude<NewsFeedCategory, 'all'>
): Exclude<NewsFeedCategory, 'all'> {
  const text = `${title} ${summary}`.toLowerCase();
  if (text.includes('sir ') || text.includes('special intensive revision') || text.includes('voter roll') || text.includes('election commission')) {
    return 'eci-sir';
  }
  if (text.includes('parliament') || text.includes('lok sabha') || text.includes('rajya sabha') || text.includes('bill') || text.includes('delimitation') || text.includes('winter session')) {
    return 'parliament';
  }
  if (text.includes('supreme court') || text.includes('high court') || text.includes('bench') || text.includes('constitutional')) {
    return 'judiciary';
  }
  if (text.includes('poll') || text.includes('election') || text.includes('counting') || text.includes('municipal') || text.includes('by-election')) {
    return 'elections';
  }
  if (text.includes('chief minister') || text.includes('assembly') || text.includes('mla') || text.includes('state')) {
    return 'state';
  }
  return fallbackCategory;
}

function inferRelatedStateId(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const st of STATES_AND_UTS) {
    if (st.name.length >= 4 && lower.includes(st.name.toLowerCase())) {
      return st.id;
    }
  }
  return undefined;
}

function extractRssItems(
  xml: string,
  category: Exclude<NewsFeedCategory, 'all'>,
  queryTag: string,
  maxAgeDays: number,
  relatedStateId?: string,
  relatedLeaderName?: string,
  forcedSourceName?: string,
  requireCivicFilter = false
): CivicNewsItem[] {
  const candidates: ParsedNewsCandidate[] = [];
  const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/gi) || [];
  const now = Date.now();
  const minAllowedTs = now - maxAgeDays * 24 * 60 * 60 * 1000;
  const maxAllowedTs = now + 24 * 60 * 60 * 1000;

  for (let i = 0; i < itemMatches.length; i++) {
    const raw = itemMatches[i];
    const rawTitle = stripTags(extractTag(raw, 'title'));
    const link = decodeHtmlEntities(extractTag(raw, 'link')).trim();
    const pubDate = stripTags(extractTag(raw, 'pubDate'));
    const sourceTag = stripTags(extractTag(raw, 'source'));
    const desc = stripTags(extractTag(raw, 'description'));
    const thumbnailUrl = extractThumbnailUrl(raw);

    const publishedTs = Date.parse(pubDate);
    if (Number.isNaN(publishedTs) || publishedTs < minAllowedTs || publishedTs > maxAllowedTs) {
      continue;
    }

    let cleanTitle = rawTitle;
    let sourceName = forcedSourceName || sourceTag;
    const dashIdx = rawTitle.lastIndexOf(' - ');
    if (!forcedSourceName && dashIdx > 24) {
      if (!sourceName) sourceName = rawTitle.slice(dashIdx + 3).trim();
      cleanTitle = rawTitle.slice(0, dashIdx).trim();
    }
    if (!cleanTitle || !link || isBoilerplateHeadline(cleanTitle)) continue;

    const cleanSummary =
      desc && desc.toLowerCase() !== cleanTitle.toLowerCase()
        ? desc.slice(0, 210)
        : `${sourceName || 'Verified News Desk'} dispatch on ${queryTag}.`;

    if (requireCivicFilter && !isCivicArticle(cleanTitle, cleanSummary)) {
      continue;
    }

    const effectiveCategory = requireCivicFilter
      ? classifyCivicCategory(cleanTitle, cleanSummary, category)
      : category;

    const platformHint: CivicNewsItem['platformHint'] =
      effectiveCategory === 'eci-sir'
        ? 'ECI Bulletin'
        : effectiveCategory === 'parliament'
        ? 'Parliament Watch'
        : effectiveCategory === 'state'
        ? 'State Pulse'
        : thumbnailUrl
        ? 'Editorial Wire'
        : 'X / News';

    const publisherDomain = inferDomain(link, forcedSourceName ? 'indianpress.in' : 'news.google.com');
    const dedupeKey = cleanTitle.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);

    candidates.push({
      publishedTs,
      dedupeKey,
      item: {
        id: `news-${effectiveCategory}-${Buffer.from(link).toString('base64').slice(0, 12)}-${i}`,
        title: cleanTitle,
        summary: cleanSummary,
        sourceName: sourceName || 'Civic News Wire',
        sourceUrl: link,
        publishedAt: new Date(publishedTs).toISOString(),
        relativeTime: formatRelativeTime(publishedTs),
        category: effectiveCategory,
        queryTag,
        platformHint,
        relatedStateId: relatedStateId ?? inferRelatedStateId(`${cleanTitle} ${cleanSummary}`),
        relatedLeaderName,
        imageUrl: thumbnailUrl,
        imageAttribution: thumbnailUrl ? `Photo / Thumbnail via ${sourceName || publisherDomain}` : null,
        publisherDomain,
        articleType: 'News Report',
      },
    });
  }

  candidates.sort((a, b) => b.publishedTs - a.publishedTs);

  const seen = new Set<string>();
  const uniqueItems: CivicNewsItem[] = [];
  for (const cand of candidates) {
    if (seen.has(cand.dedupeKey)) continue;
    seen.add(cand.dedupeKey);
    uniqueItems.push(cand.item);
  }

  return uniqueItems;
}

async function fetchDirectPublisherRss(feed: PublisherFeedConfig, limit = 14): Promise<CivicNewsItem[]> {
  const cacheKey = `direct::${feed.id}`;
  const cached = newsCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < NEWS_CACHE_TTL_MS) {
    return cached.items.map((item) => ({
      ...item,
      relativeTime: formatRelativeTime(Date.parse(item.publishedAt)),
    }));
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'JanatantraNewsWire/2.0 (Editorial Civic Intelligence)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const xml = await res.text();
    const items = extractRssItems(
      xml,
      feed.defaultCategory,
      feed.name,
      PRIMARY_MAX_AGE_DAYS,
      undefined,
      undefined,
      feed.name.split(' · ')[0],
      true
    ).slice(0, limit);

    ingestionHealth.set(feed.id, {
      id: feed.id,
      sourceName: feed.name,
      sourceUrl: feed.url,
      category: 'News RSS Wire',
      lastFetchedAt: new Date().toISOString(),
      status: items.length > 0 ? 'Active' : 'Delayed',
      recordsIndexed: items.length,
      note: `${items.filter((x) => Boolean(x.imageUrl)).length} stories with publisher thumbnails.`,
    });

    if (items.length > 0) {
      newsCache.set(cacheKey, { fetchedAt: Date.now(), items });
    }
    return items;
  } catch (err) {
    ingestionHealth.set(feed.id, {
      id: feed.id,
      sourceName: feed.name,
      sourceUrl: feed.url,
      category: 'News RSS Wire',
      lastFetchedAt: new Date().toISOString(),
      status: 'Delayed',
      recordsIndexed: cached?.items.length ?? 0,
      note: err instanceof Error ? err.message : 'Feed timeout',
    });
    return cached?.items ?? [];
  }
}

async function fetchGoogleNewsRss(
  query: string,
  category: Exclude<NewsFeedCategory, 'all'>,
  queryTag: string,
  limit = 10,
  relatedStateId?: string,
  relatedLeaderName?: string,
  whenDays = 14,
  maxAgeDays = PRIMARY_MAX_AGE_DAYS
): Promise<CivicNewsItem[]> {
  const datedQuery = /\bwhen:\d+[dhmy]\b/i.test(query) ? query : `${query} when:${whenDays}d`;
  const cacheKey = `${category}::${datedQuery.toLowerCase()}::${maxAgeDays}::${limit}`;
  const cached = newsCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < NEWS_CACHE_TTL_MS) {
    return cached.items.map((item) => ({
      ...item,
      relativeTime: formatRelativeTime(Date.parse(item.publishedAt)),
    }));
  }

  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(datedQuery)}&hl=en-IN&gl=IN&ceid=IN:en`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'JanatantraCivicExplorer/2.0 (https://sansad.in)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`RSS HTTP ${res.status}`);
    }
    const xml = await res.text();
    const parsed = extractRssItems(xml, category, queryTag, maxAgeDays, relatedStateId, relatedLeaderName).slice(
      0,
      limit
    );
    if (parsed.length > 0) {
      newsCache.set(cacheKey, { fetchedAt: Date.now(), items: parsed });
    }
    return parsed;
  } catch (err) {
    console.warn(`[NewsFeedService] Live RSS fetch failed for "${datedQuery}":`, err instanceof Error ? err.message : err);
    return cached?.items ?? [];
  }
}

async function fetchFreshWithWindowFallback(
  query: string,
  category: Exclude<NewsFeedCategory, 'all'>,
  queryTag: string,
  limit: number,
  relatedStateId?: string,
  relatedLeaderName?: string
): Promise<CivicNewsItem[]> {
  const recent = await fetchGoogleNewsRss(query, category, queryTag, limit, relatedStateId, relatedLeaderName, 14, PRIMARY_MAX_AGE_DAYS);
  if (recent.length >= Math.min(3, limit)) {
    return recent;
  }
  const extended = await fetchGoogleNewsRss(
    query,
    category,
    queryTag,
    limit,
    relatedStateId,
    relatedLeaderName,
    30,
    EXTENDED_MAX_AGE_DAYS
  );
  if (extended.length === 0) return recent;
  const merged = [...recent, ...extended];
  const seen = new Set<string>();
  const deduped: CivicNewsItem[] = [];
  for (const item of merged) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  deduped.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return deduped.slice(0, limit);
}

function mergeAndRankArticles(groups: CivicNewsItem[][], limit: number): CivicNewsItem[] {
  const seen = new Set<string>();
  const combined: CivicNewsItem[] = [];
  for (const list of groups) {
    for (const item of list) {
      const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
  }
  // Prefer fresher timestamp, breaking ties in favor of items with real publisher thumbnails
  combined.sort((a, b) => {
    const diff = Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    if (Math.abs(diff) > 3 * 3600 * 1000) return diff;
    return (b.imageUrl ? 1 : 0) - (a.imageUrl ? 1 : 0) || diff;
  });
  return combined.slice(0, limit);
}

export async function getCivicNewsFeed(options: {
  category?: NewsFeedCategory;
  q?: string;
  stateId?: string;
  leader?: string;
  limit?: number;
}): Promise<{
  items: CivicNewsItem[];
  source: 'live-rss' | 'cached-rss' | 'unavailable';
  socials: OfficialSocialChannel[];
  queryApplied: string;
}> {
  const category = options.category ?? 'all';
  const limit = Math.min(36, Math.max(3, options.limit ?? 12));

  // 1. Custom Leader / Constituency Query
  if (options.leader && options.leader.trim()) {
    const leaderName = options.leader.trim();
    const q = `${leaderName} India MP OR MLA OR Parliament OR Election`;
    let items = await fetchFreshWithWindowFallback(q, 'leaders', leaderName, limit, options.stateId, leaderName);
    if (items.length < 3 && options.stateId && options.stateId !== 'ALL') {
      const st = STATES_AND_UTS.find((s) => s.id === options.stateId);
      const stateLabel = st?.name ?? options.stateId;
      const stateItems = await fetchFreshWithWindowFallback(
        `"${stateLabel}" Election Commission OR SIR OR Assembly OR MLA OR Lok Sabha`,
        'state',
        `${stateLabel} Pulse`,
        limit,
        options.stateId
      );
      items = mergeAndRankArticles([items, stateItems], limit);
    }
    return {
      items,
      source: items.length > 0 ? 'live-rss' : 'unavailable',
      socials: OFFICIAL_SOCIAL_CHANNELS,
      queryApplied: `${q} (fresh <=35d)`,
    };
  }

  // 2. Free-text query
  if (options.q && options.q.trim()) {
    const q = `${options.q.trim()} India`;
    const items = await fetchFreshWithWindowFallback(q, 'leaders', options.q.trim(), limit, options.stateId);
    return {
      items,
      source: items.length > 0 ? 'live-rss' : 'unavailable',
      socials: OFFICIAL_SOCIAL_CHANNELS,
      queryApplied: `${q} when:14d`,
    };
  }

  // 3. State-scoped news
  if (options.stateId && options.stateId !== 'ALL') {
    const st = STATES_AND_UTS.find((s) => s.id === options.stateId);
    const stateLabel = st?.name ?? options.stateId;
    const q = `"${stateLabel}" Election Commission OR SIR OR Assembly OR MLA OR Lok Sabha`;
    const [googleState, hinduStates] = await Promise.all([
      fetchFreshWithWindowFallback(q, 'state', stateLabel, limit, options.stateId),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[1], 14),
    ]);
    const matchingDirect = hinduStates.filter(
      (x) =>
        x.relatedStateId === options.stateId ||
        `${x.title} ${x.summary}`.toLowerCase().includes(stateLabel.toLowerCase())
    );
    const items = mergeAndRankArticles([matchingDirect, googleState], limit);
    return {
      items,
      source: items.length > 0 ? 'live-rss' : 'unavailable',
      socials: OFFICIAL_SOCIAL_CHANNELS,
      queryApplied: `${q} + Publisher State RSS`,
    };
  }

  // 4. Category-specific feeds (combining direct thumbnail-rich publisher RSS + Google News)
  if (category === 'eci-sir') {
    const q = '"Election Commission of India" OR "Special Intensive Revision" SIR voter roll ECI';
    const [gItems, ...pubLists] = await Promise.all([
      fetchFreshWithWindowFallback(q, 'eci-sir', 'ECI & SIR Roll Revision', limit),
      ...PUBLISHER_FEEDS.map((f) => fetchDirectPublisherRss(f, 12)),
    ]);
    const directEci = pubLists.flat().filter((x) => x.category === 'eci-sir');
    const items = mergeAndRankArticles([directEci, gItems], limit);
    return { items, source: items.length > 0 ? 'live-rss' : 'unavailable', socials: OFFICIAL_SOCIAL_CHANNELS, queryApplied: `${q} + Direct RSS` };
  }

  if (category === 'parliament') {
    const q = '"Lok Sabha" OR "Rajya Sabha" OR "Winter Session" OR "Delimitation" OR "Sansad" Parliament India';
    const [gItems, hinduNat, ht] = await Promise.all([
      fetchFreshWithWindowFallback(q, 'parliament', 'Parliament & Legislation', limit),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[0], 14),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[2], 14),
    ]);
    const directParl = [...hinduNat, ...ht].filter((x) => x.category === 'parliament');
    const items = mergeAndRankArticles([directParl, gItems], limit);
    return { items, source: items.length > 0 ? 'live-rss' : 'unavailable', socials: OFFICIAL_SOCIAL_CHANNELS, queryApplied: `${q} + Direct RSS` };
  }

  if (category === 'elections') {
    const q = 'India election counting OR polling OR municipal election OR "State Election Commission" OR by-election';
    const [gItems, toi, hinduNat] = await Promise.all([
      fetchFreshWithWindowFallback(q, 'elections', 'Elections & Counting', limit),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[3], 14),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[0], 12),
    ]);
    const directElec = [...toi, ...hinduNat].filter((x) => x.category === 'elections');
    const items = mergeAndRankArticles([directElec, gItems], limit);
    return { items, source: items.length > 0 ? 'live-rss' : 'unavailable', socials: OFFICIAL_SOCIAL_CHANNELS, queryApplied: `${q} + Direct RSS` };
  }

  if (category === 'judiciary') {
    const q = '"Supreme Court of India" OR "High Court" election OR constitution OR Parliament OR ECI India';
    const [gItems, hinduNat, ht] = await Promise.all([
      fetchFreshWithWindowFallback(q, 'judiciary', 'Constitutional Judiciary', limit),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[0], 12),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[2], 12),
    ]);
    const directJud = [...hinduNat, ...ht].filter((x) => x.category === 'judiciary');
    const items = mergeAndRankArticles([directJud, gItems], limit);
    return { items, source: items.length > 0 ? 'live-rss' : 'unavailable', socials: OFFICIAL_SOCIAL_CHANNELS, queryApplied: `${q} + Direct RSS` };
  }

  if (category === 'policy') {
    const q = 'India Union Cabinet policy OR governance OR ministry reform OR scheme';
    const [gItems, ht, hinduNat] = await Promise.all([
      fetchFreshWithWindowFallback(q, 'policy', 'Governance & Policy', limit),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[2], 12),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[0], 12),
    ]);
    const directPol = [...ht, ...hinduNat].filter((x) => x.category === 'policy');
    const items = mergeAndRankArticles([directPol, gItems], limit);
    return { items, source: items.length > 0 ? 'live-rss' : 'unavailable', socials: OFFICIAL_SOCIAL_CHANNELS, queryApplied: `${q} + Direct RSS` };
  }

  if (category === 'leaders') {
    const q = 'India Lok Sabha MP MLA Chief Minister political highlights OR statement';
    const items = await fetchFreshWithWindowFallback(q, 'leaders', 'Leaders & Public Discourse', limit);
    return { items, source: items.length > 0 ? 'live-rss' : 'unavailable', socials: OFFICIAL_SOCIAL_CHANNELS, queryApplied: `${q} when:14d` };
  }

  if (category === 'state') {
    const q = 'India state Vidhan Sabha by-election MLA constituency news';
    const [gItems, hinduStates] = await Promise.all([
      fetchFreshWithWindowFallback(q, 'state', 'State Assemblies', limit),
      fetchDirectPublisherRss(PUBLISHER_FEEDS[1], 16),
    ]);
    const items = mergeAndRankArticles([hinduStates, gItems], limit);
    return { items, source: items.length > 0 ? 'live-rss' : 'unavailable', socials: OFFICIAL_SOCIAL_CHANNELS, queryApplied: `${q} + Direct RSS` };
  }

  // 5. 'all' — Blend thumbnail-rich Publisher RSS + targeted ECI/SIR + Parliament + Elections
  const perBucket = Math.max(5, Math.ceil(limit / 2));
  const [hinduNat, hinduStates, htIndia, toiIndia, eciItems, parlItems] = await Promise.all([
    fetchDirectPublisherRss(PUBLISHER_FEEDS[0], 12),
    fetchDirectPublisherRss(PUBLISHER_FEEDS[1], 10),
    fetchDirectPublisherRss(PUBLISHER_FEEDS[2], 10),
    fetchDirectPublisherRss(PUBLISHER_FEEDS[3], 10),
    fetchFreshWithWindowFallback(
      '"Election Commission of India" OR "Special Intensive Revision" SIR voter roll',
      'eci-sir',
      'ECI & SIR',
      perBucket
    ),
    fetchFreshWithWindowFallback(
      '"Lok Sabha" OR "Rajya Sabha" OR "Winter Session" OR "Delimitation" India Parliament',
      'parliament',
      'Parliament',
      perBucket
    ),
  ]);

  const items = mergeAndRankArticles([hinduNat, htIndia, toiIndia, hinduStates, eciItems, parlItems], limit);

  return {
    items,
    source: items.length > 0 ? 'live-rss' : 'unavailable',
    socials: OFFICIAL_SOCIAL_CHANNELS,
    queryApplied: 'Combined Publisher RSS (The Hindu, HT, TOI w/ Thumbnails) + ECI/SIR + Parliament',
  };
}

export async function getLatestPoliticalNews(options: {
  category?: NewsFeedCategory;
  q?: string;
  stateId?: string;
  leader?: string;
  limit?: number;
}) {
  return getCivicNewsFeed(options);
}

export async function getRepresentativeNews(idOrName: string, stateId?: string) {
  let queryName = idOrName.trim();
  let matchedStateId = stateId;
  if (/^\d+$/.test(queryName)) {
    const mpsno = Number(queryName);
    const { members } = await getSansadMembers();
    const mp = members.find((m) => m.mpsno === mpsno);
    if (mp) {
      queryName = mp.mpFirstLastName;
      if (!matchedStateId) {
        const st = STATES_AND_UTS.find((s) => s.name.toLowerCase() === (mp.stateName || '').toLowerCase());
        matchedStateId = st?.id;
      }
    }
  }
  return getCivicNewsFeed({ leader: queryName, stateId: matchedStateId, limit: 8 });
}

export async function getConstituencyNews(constituencyName: string, stateId?: string) {
  const st = stateId ? STATES_AND_UTS.find((s) => s.id === stateId) : undefined;
  const cleanName = constituencyName.replace(/\s*\((?:SC|ST|PC-\d+|AC-\d+)\)\s*/gi, '').trim();
  const q = st
    ? `"${cleanName}" "${st.name}" election OR MP OR MLA OR constituency`
    : `"${cleanName}" India constituency election OR MP OR MLA`;
  return getCivicNewsFeed({ q, stateId, limit: 8 });
}

// --- Trending Topic Clustering + Multi-Perspective Attributed Reactions ---

interface TopicSeed {
  id: string;
  title: string;
  category: TrendingTopicRecord['category'];
  keywords: string[];
  neutralSummary: string;
  whyItMatters: string;
  crossStateImportance: string;
  relatedStateIds: string[];
  relatedBillIds: string[];
  officialAnnouncements: Array<{ title: string; authority: string; date: string; url: string }>;
  governmentPosition: string;
  oppositionPosition: string;
  timeline: Array<{ date: string; headline: string; type: 'Official' | 'Parliament' | 'Judiciary' | 'Media' }>;
  historicalContext: Array<{ year: string; title: string; detail: string; linkedElectionId?: string }>;
  sources: Array<{ name: string; url: string }>;
  reactions: Omit<PoliticalReactionItem, 'id' | 'topicId'>[];
}

const TOPIC_SEEDS: TopicSeed[] = [
  {
    id: 'topic-winter-session-2026',
    title: 'Parliament Winter Session 2026 & Delimitation Legislative Follow-Up',
    category: 'Parliament',
    keywords: ['winter session', 'parliament', 'lok sabha', 'rajya sabha', 'delimitation', '132nd', 'bill'],
    neutralSummary:
      'The 18th Lok Sabha and 269th Rajya Sabha are scheduled to convene from December 21 to December 30, 2026 (7 sitting days) with delimitation implementation rules, Union Territory amendments, and pending sectoral bills listed on the legislative agenda.',
    whyItMatters:
      'Determines legislative calendars for constitutional seat expansion under the Delimitation (Second) Bill 2026 and affects federal seat representation across all 28 States and 8 UTs.',
    crossStateImportance: 'National · Impacts all 543 Parliamentary and 4,123+ Assembly Constituencies',
    relatedStateIds: ['in-dl', 'in-up', 'in-tn', 'in-jh'],
    relatedBillIds: ['bill-delimitation-second-2026', 'bill-const-132-amendment-2026', 'bill-ut-laws-second-2026'],
    officialAnnouncements: [
      {
        title: 'Winter Session 2026 Summons & 7-Sitting Calendar (Dec 21–30)',
        authority: 'Ministry of Parliamentary Affairs / Digital Sansad',
        date: '2026-12-05',
        url: 'https://sansad.in/ls/bulletin',
      },
      {
        title: 'PRS Legislative BillTrack: Active 2026 Legislative List',
        authority: 'PRS Legislative Research',
        date: '2026-12-06',
        url: 'https://prsindia.org/billtrack',
      },
    ],
    governmentPosition:
      'Union Parliamentary Affairs leadership emphasizes concise, productive legislative sittings to clear committee-reviewed bills, modernize statutory frameworks, and advance constitutional women-reservation preparedness.',
    oppositionPosition:
      'Opposition floor leaders demand extended floor debate on Special Intensive Revision (SIR) electoral rolls, federal formula safeguards in delimitation rules, and state mineral revenue protections.',
    timeline: [
      { date: '2026-12-21', headline: 'Winter Session Commencement (Lok Sabha & Rajya Sabha)', type: 'Parliament' },
      { date: '2026-12-05', headline: 'All-party business advisory & session bulletin issued', type: 'Official' },
      { date: '2026-08-12', headline: 'Delimitation (Second) Bill 2026 considered in Monsoon Session', type: 'Parliament' },
    ],
    historicalContext: [
      { year: '2024', title: '18th Lok Sabha General Election', detail: 'Formed current coalition Lok Sabha composition (543 seats, NDA majority).', linkedElectionId: 'ls-2024' },
      { year: '2002', title: '84th Constitutional Amendment & 2002 Delimitation Commission', detail: 'Extended the 1971 seat freeze until post-2026 Census publication.' },
    ],
    sources: [
      { name: 'Digital Sansad (sansad.in)', url: 'https://sansad.in/' },
      { name: 'PRS Legislative Research', url: 'https://prsindia.org/billtrack' },
    ],
    reactions: [
      {
        speakerName: 'Kiren Rijiju',
        designation: 'Union Minister of Parliamentary Affairs',
        partyCode: 'BJP',
        partyOrOrg: 'Government of India / NDA',
        stanceGroup: 'Government / Ruling',
        statementType: 'Official Position',
        summary: 'Ministry of Parliamentary Affairs bulletin outlines structured legislative time across 7 sittings in December 2026 for pending financial and statutory business.',
        publishedAt: '2026-12-05',
        sourceName: 'Digital Sansad / Press Bulletin',
        sourceUrl: 'https://sansad.in/',
        relatedStateId: 'in-ar',
      },
      {
        speakerName: 'Gaurav Gogoi',
        designation: 'Deputy Leader in Lok Sabha',
        partyCode: 'INC',
        partyOrOrg: 'Indian National Congress',
        stanceGroup: 'Opposition',
        statementType: 'News Report of Reaction',
        summary: 'Opposition parliamentary floor managers sought dedicated Question Hour & Zero Hour time on electoral roll revision and federal delimitation safeguards.',
        publishedAt: '2026-12-05',
        sourceName: 'The Hindu Parliamentary Wire',
        sourceUrl: 'https://www.thehindu.com/news/national/',
        relatedStateId: 'in-as',
      },
      {
        speakerName: 'Derek O\'Brien',
        designation: 'Leader of AITC Parliamentary Party (RS)',
        partyCode: 'AITC',
        partyOrOrg: 'All India Trinamool Congress',
        stanceGroup: 'Regional Party',
        statementType: 'Parliamentary Record',
        summary: 'Submitted notice requesting rule-based floor time for federal state financing and West Bengal statutory clearances ahead of 2026 polls.',
        publishedAt: '2026-12-04',
        sourceName: 'Rajya Sabha Business Record',
        sourceUrl: 'https://sansad.in/rs',
        relatedStateId: 'in-wb',
      },
    ],
  },
  {
    id: 'topic-eci-sir-2026',
    title: 'Special Intensive Revision (SIR) Phase II & Electoral Roll Accuracy',
    category: 'Elections & Rolls',
    keywords: ['sir', 'special intensive revision', 'electoral roll', 'voter', 'eci', 'election commission', 'form 6'],
    neutralSummary:
      'Following Phase I completion in Bihar prior to its 2025 Assembly polls, the Election Commission is concluding Phase II of the Special Intensive Revision (SIR) across 12 States and Union Territories ahead of 2026–2027 electoral cycles.',
    whyItMatters:
      'Directly governs voter inclusion, Form 6 additions, shifted/deceased omissions, and polling station rationalization for crores of registered citizens.',
    crossStateImportance: 'Multi-State (12 States & UTs incl. WB, TN, KL, UP, Jharkhand, Telangana)',
    relatedStateIds: ['in-br', 'in-wb', 'in-tn', 'in-kl', 'in-jh', 'in-up'],
    relatedBillIds: [],
    officialAnnouncements: [
      {
        title: 'ECI Special Intensive Revision (SIR) Phase II Roll Timeline & Form 6 Portal',
        authority: 'Election Commission of India',
        date: '2026-12-05',
        url: 'https://voters.eci.gov.in/',
      },
    ],
    governmentPosition:
      'Election authorities state that house-to-house BLO verification eliminates duplicate, deceased, and permanently shifted entries while providing transparent Form 6/7/8 appellate remedies.',
    oppositionPosition:
      'Opposition parties and civil-society monitors urge booth-level publication of omission lists, extended Form 6 window for migrant workers, and independent audit transparency.',
    timeline: [
      { date: '2026-12-15', headline: 'Scheduled Final SIR Phase II Roll Publication Target', type: 'Official' },
      { date: '2025-11-23', headline: 'First post-SIR state election completed in Bihar (61.4% turnout)', type: 'Official' },
    ],
    historicalContext: [
      { year: '2025', title: 'Bihar Assembly Election (Post-SIR Phase I)', detail: 'First comprehensive intensive revision cycle preceding a full state election.', linkedElectionId: 'vs-br-2025' },
      { year: '2024', title: '18th Lok Sabha Baseline Roll', detail: '96.88 Crore registered electors nationwide.', linkedElectionId: 'ls-2024' },
    ],
    sources: [
      { name: 'ECI Voters Service Portal', url: 'https://voters.eci.gov.in/' },
      { name: 'Election Commission Press Releases', url: 'https://www.eci.gov.in/press-releases' },
    ],
    reactions: [
      {
        speakerName: 'Election Commission of India',
        designation: 'Constitutional Poll Authority (Art. 324)',
        partyCode: 'ECI',
        partyOrOrg: 'Election Commission of India',
        stanceGroup: 'Constitutional Institution',
        statementType: 'Official Position',
        summary: 'ECI reiterated that every draft omission undergoes statutory notice, hearing, and Form 6 restoration window before final electoral roll certification.',
        publishedAt: '2026-12-05',
        sourceName: 'ECI Official Press Note',
        sourceUrl: 'https://www.eci.gov.in/',
      },
      {
        speakerName: 'Kanimozhi Karunanidhi',
        designation: 'Lok Sabha MP & DMK Parliamentary Party Leader',
        partyCode: 'DMK',
        partyOrOrg: 'Dravida Munnetra Kazhagam',
        stanceGroup: 'Regional Party',
        statementType: 'News Report of Reaction',
        summary: 'Called for booth-by-booth public disclosure of deletion reasons across Tamil Nadu and southern states ahead of 2026 Assembly rolls.',
        publishedAt: '2026-12-04',
        sourceName: 'The Hindu States Desk',
        sourceUrl: 'https://www.thehindu.com/news/states/',
        relatedStateId: 'in-tn',
      },
    ],
  },
  {
    id: 'topic-tripura-ulb-2026',
    title: 'Tripura Municipal & Urban Local Body Counting (334 Wards)',
    category: 'State Politics',
    keywords: ['tripura', 'agartala', 'municipal', 'local body', 'ward', 'tipra', 'counting'],
    neutralSummary:
      'State Election Commission, Tripura is conducting counting across 334 urban local body wards including the 51-ward Agartala Municipal Corporation following 78.4% polling.',
    whyItMatters:
      'Demonstrates the distinct statutory role of State Election Commissions (Article 243ZA) and tests urban political alignments in Northeast India.',
    crossStateImportance: 'Tripura · Urban Self-Government (Article 243ZA)',
    relatedStateIds: ['in-tr'],
    relatedBillIds: [],
    officialAnnouncements: [
      {
        title: 'SEC Tripura Ward-Wise Counting & Returning Officer Declarations',
        authority: 'State Election Commission, Tripura',
        date: '2026-12-06',
        url: 'https://sec.tripura.gov.in/',
      },
    ],
    governmentPosition:
      'Ruling coalition highlights urban infrastructure delivery and civic stability across municipal councils.',
    oppositionPosition:
      'Opposition and regional parties emphasize ward-level civic representation, tribal-town autonomy, and transparent Returning Officer tabulation.',
    timeline: [
      { date: '2026-12-06', headline: 'Ward counting in progress (268 declared, 66 pending)', type: 'Official' },
      { date: '2026-12-04', headline: 'Polling completed at 78.4% provisional turnout', type: 'Official' },
    ],
    historicalContext: [
      { year: '2021', title: 'Previous Tripura Municipal Cycle', detail: '334 urban wards polled under SEC Tripura supervision.', linkedElectionId: 'sec-tr-ulb-2026' },
    ],
    sources: [
      { name: 'SEC Tripura Portal', url: 'https://sec.tripura.gov.in/' },
    ],
    reactions: [
      {
        speakerName: 'Biplab Kumar Deb',
        designation: 'Lok Sabha MP (Tripura West)',
        partyCode: 'BJP',
        partyOrOrg: 'Bharatiya Janata Party',
        stanceGroup: 'Government / Ruling',
        statementType: 'News Report of Reaction',
        summary: 'Highlighted early municipal ward declarations in West Tripura as citizen endorsement of urban civic development.',
        publishedAt: '2026-12-06',
        sourceName: 'Regional Press Wire',
        sourceUrl: 'https://www.thehindu.com/news/states/',
        relatedStateId: 'in-tr',
      },
    ],
  },
  {
    id: 'topic-state-assembly-cycle-2026',
    title: 'Upcoming 2026 State & UT Assemblies (WB, TN, Kerala, Assam & Puducherry)',
    category: 'Elections & Rolls',
    keywords: ['west bengal', 'tamil nadu', 'kerala', 'assam', 'puducherry', 'assembly election', 'vidhan sabha'],
    neutralSummary:
      'Preparatory electoral roll audits, alliance seat-sharing consultations, and booth infrastructure inspections are underway across 824 cumulative Assembly constituencies in 4 States and 1 Union Territory.',
    whyItMatters:
      'Shapes State legislative majorities, future Rajya Sabha biennial seats, and Presidential Electoral College composition.',
    crossStateImportance: '5 Legislatures · 824 Assembly Seats (WB 294, TN 234, KL 140, AS 126, PY 30)',
    relatedStateIds: ['in-wb', 'in-tn', 'in-kl', 'in-as', 'in-py'],
    relatedBillIds: ['bill-kerala-alteration-name-2026'],
    officialAnnouncements: [
      {
        title: 'ECI Preparatory Review of Electoral Rolls & EVMs for 2026 Assemblies',
        authority: 'Election Commission of India',
        date: '2026-12-03',
        url: 'https://www.eci.gov.in/',
      },
    ],
    governmentPosition:
      'National and state NDA constituents highlight infrastructure, welfare saturation, and central scheme coordination.',
    oppositionPosition:
      'Incumbent state parties in WB, TN, and Kerala campaign on fiscal federalism, language-cultural autonomy, and state welfare models.',
    timeline: [
      { date: '2026-12-03', headline: 'CEO readiness & SIR Phase II disposal reviews across 5 poll-bound regions', type: 'Official' },
    ],
    historicalContext: [
      { year: '2021', title: '2021 Assembly Cycle Baseline', detail: 'AITC won 215 (WB), DMK+ won 159 (TN), LDF won 99 (KL), NDA won 75 (AS), AINRC+ won 16 (PY).' },
    ],
    sources: [
      { name: 'ECI Official Portal', url: 'https://www.eci.gov.in/' },
      { name: 'The Hindu States', url: 'https://www.thehindu.com/news/states/' },
    ],
    reactions: [
      {
        speakerName: 'Abhishek Banerjee',
        designation: 'Lok Sabha MP (Diamond Harbour)',
        partyCode: 'AITC',
        partyOrOrg: 'All India Trinamool Congress',
        stanceGroup: 'Regional Party',
        statementType: 'News Report of Reaction',
        summary: 'Emphasized state booth-level preparedness and state fiscal dues ahead of the 2026 West Bengal Assembly cycle.',
        publishedAt: '2026-12-03',
        sourceName: 'Indian Political Wire',
        sourceUrl: 'https://www.thehindu.com/news/states/',
        relatedStateId: 'in-wb',
      },
    ],
  },
  {
    id: 'topic-parliament-bills-2026',
    title: 'Mines, Co-operatives & Union Territory Legislative Reform Bills',
    category: 'Policy',
    keywords: ['mines', 'mineral', 'cooperative', 'co-operative', 'cabinet', 'policy', 'reform', 'jharkhand'],
    neutralSummary:
      'Key sector bills tracked on PRS BillTrack—covering critical minerals (MMDR Amendment), National Co-operative Development Corporation financing, and UT governance—are lined up for Winter Session consideration.',
    whyItMatters:
      'Directly affects District Mineral Foundation revenues in Jharkhand/Odisha, cooperative credit access, and UT local-body coordination.',
    crossStateImportance: 'Jharkhand, Odisha, Chhattisgarh, Maharashtra & Union Territories',
    relatedStateIds: ['in-jh', 'in-or', 'in-ct', 'in-mh'],
    relatedBillIds: ['bill-mmdr-amendment-2026', 'bill-ncdc-amendment-2026', 'bill-ut-laws-second-2026'],
    officialAnnouncements: [
      {
        title: 'PRS Legislative BillTrack: Pending Sectoral Bills 2026',
        authority: 'PRS Legislative Research',
        date: '2026-12-06',
        url: 'https://prsindia.org/billtrack',
      },
    ],
    governmentPosition:
      'Sponsors state that statutory amendments speed up critical mineral auctions and rural cooperative credit liquidity.',
    oppositionPosition:
      'State representatives from mineral belts urge stronger state-government royalty shares and Gram Sabha environmental consent.',
    timeline: [
      { date: '2026-08-04', headline: 'MMDR & NCDC Amendments listed for House deliberation', type: 'Parliament' },
    ],
    historicalContext: [
      { year: '2023', title: 'MMDR Amendment Act 2023', detail: 'Opened critical minerals including lithium and cobalt to private exploration.' },
    ],
    sources: [
      { name: 'PRS BillTrack', url: 'https://prsindia.org/billtrack' },
    ],
    reactions: [
      {
        speakerName: 'Vijay Kumar Hansdak',
        designation: 'Lok Sabha MP (Rajmahal, Jharkhand)',
        partyCode: 'JMM',
        partyOrOrg: 'Jharkhand Mukti Morcha',
        stanceGroup: 'Regional Party',
        statementType: 'Parliamentary Record',
        summary: 'Advocated statutory safeguards ensuring mineral-bearing tribal districts in Jharkhand retain primary District Mineral Foundation oversight.',
        publishedAt: '2026-12-02',
        sourceName: 'Digital Sansad Parliamentary Record',
        sourceUrl: 'https://sansad.in/ls',
        relatedStateId: 'in-jh',
      },
    ],
  },
  {
    id: 'topic-judiciary-constitutional-2026',
    title: 'Supreme Court Constitutional & Electoral Jurisprudence Watch',
    category: 'Judiciary',
    keywords: ['supreme court', 'high court', 'constitution', 'tribunal', 'judge', 'petition', 'bench'],
    neutralSummary:
      'Constitutional benches continue hearing petitions affecting Tribunal autonomy, municipal OBC reservation compliance, and electoral transparency norms.',
    whyItMatters:
      'Judicial rulings directly determine timelines for stalled Urban Local Body elections (such as Jharkhand & Maharashtra) and statutory commissions.',
    crossStateImportance: 'National · Impacts Tribunal Reforms & State Municipal Election Schedules',
    relatedStateIds: ['in-jh', 'in-mh', 'in-dl'],
    relatedBillIds: ['bill-tribunals-reforms-2026'],
    officialAnnouncements: [
      {
        title: 'PRS Legislative Summary: The Tribunals Reforms Bill, 2026',
        authority: 'PRS Legislative Research',
        date: '2026-12-05',
        url: 'https://prsindia.org/billtrack/the-tribunals-reforms-bill-2026',
      },
    ],
    governmentPosition:
      'Centre maintains legislative competence to standardize tribunal tenure and streamline administrative adjudication.',
    oppositionPosition:
      'Constitutional petitioners argue selection committee parity and fixed 5-year tenure are essential for judicial independence.',
    timeline: [
      { date: '2026-11-28', headline: 'Tribunals & local body reservation compliance listed before SC', type: 'Judiciary' },
    ],
    historicalContext: [
      { year: '2021', title: 'Tribunals Reforms Act 2021', detail: 'Subject of sustained Supreme Court scrutiny over member service conditions.' },
    ],
    sources: [
      { name: 'Supreme Court of India', url: 'https://www.sci.gov.in/' },
      { name: 'PRS BillTrack', url: 'https://prsindia.org/billtrack' },
    ],
    reactions: [
      {
        speakerName: 'Prashant Bhushan / Legal Petitioners',
        designation: 'Constitutional Counsel & Election Watch',
        partyCode: 'CIVIC',
        partyOrOrg: 'Independent Civic Bar',
        stanceGroup: 'Independent Analysis',
        statementType: 'Official Position',
        summary: 'Written submissions emphasize adherence to Supreme Court precedent on tribunal independence and timely local-body polls under Part IXA.',
        publishedAt: '2026-12-01',
        sourceName: 'Constitutional Court Reporting',
        sourceUrl: 'https://www.sci.gov.in/',
      },
    ],
  },
];

let mpIndexCache: Map<string, number> | null = null;
async function getMpLookup(): Promise<Map<string, number>> {
  if (mpIndexCache) return mpIndexCache;
  const { members } = await getSansadMembers();
  const map = new Map<string, number>();
  for (const m of members) {
    map.set(m.mpFirstLastName.toLowerCase(), m.mpsno);
  }
  mpIndexCache = map;
  return map;
}

function resolveMpsno(lookup: Map<string, number>, speakerName: string): number | undefined {
  const lower = speakerName.toLowerCase();
  if (lookup.has(lower)) return lookup.get(lower);
  for (const [name, mpsno] of lookup.entries()) {
    if (name.includes(lower) || lower.includes(name)) return mpsno;
  }
  return undefined;
}

export async function getTrendingTopics(): Promise<TrendingTopicRecord[]> {
  const [{ items: liveWire }, mpLookup] = await Promise.all([
    getCivicNewsFeed({ category: 'all', limit: 36 }),
    getMpLookup(),
  ]);

  const topics: TrendingTopicRecord[] = TOPIC_SEEDS.map((seed) => {
    const matchedArticles = liveWire.filter((art) => {
      const hay = `${art.title} ${art.summary} ${art.queryTag}`.toLowerCase();
      return seed.keywords.some((kw) => hay.includes(kw));
    });

    // Ensure at least top relevant articles appear; if sparse, borrow by matching category
    const categoryFallback =
      matchedArticles.length >= 2
        ? matchedArticles
        : [
            ...matchedArticles,
            ...liveWire.filter((art) => {
              if (matchedArticles.some((m) => m.id === art.id)) return false;
              if (seed.category === 'Parliament') return art.category === 'parliament';
              if (seed.category === 'Elections & Rolls') return art.category === 'eci-sir' || art.category === 'elections';
              if (seed.category === 'State Politics') return art.category === 'state' || art.category === 'elections';
              if (seed.category === 'Judiciary') return art.category === 'judiciary';
              return art.category === 'policy';
            }),
          ];

    const articles = categoryFallback.slice(0, 8);
    const uniqueSources = new Set(articles.map((a) => a.sourceName));
    const independentSourceCount = Math.max(seed.sources.length, uniqueSources.size);
    const latestTs = articles[0] ? Date.parse(articles[0].publishedAt) : Date.now();
    const recencyHours = Math.max(1, Math.floor((Date.now() - latestTs) / 3600000));
    const trendScore = Math.min(
      99,
      64 + articles.length * 4 + independentSourceCount * 3 - Math.min(18, Math.floor(recencyHours / 12))
    );

    const enrichedReactions: PoliticalReactionItem[] = seed.reactions.map((r, idx) => ({
      ...r,
      id: `react-${seed.id}-${idx}`,
      topicId: seed.id,
      relatedMpsno: resolveMpsno(mpLookup, r.speakerName),
    }));

    const relatedMpsnos = Array.from(
      new Set(enrichedReactions.map((r) => r.relatedMpsno).filter((n): n is number => typeof n === 'number'))
    );

    return {
      id: seed.id,
      title: seed.title,
      category: seed.category,
      neutralSummary: seed.neutralSummary,
      whyItMatters: seed.whyItMatters,
      trendScore,
      independentSourceCount,
      crossStateImportance: seed.crossStateImportance,
      recencyLabel: articles[0]?.relativeTime ?? 'Updated today',
      lastUpdated: new Date(latestTs).toISOString(),
      relatedStateIds: seed.relatedStateIds,
      relatedBillIds: seed.relatedBillIds,
      relatedMpsnos,
      officialAnnouncements: seed.officialAnnouncements,
      governmentPosition: seed.governmentPosition,
      oppositionPosition: seed.oppositionPosition,
      timeline: seed.timeline,
      articles,
      reactions: enrichedReactions,
      historicalContext: seed.historicalContext,
      sources: seed.sources,
    };
  });

  return topics.sort((a, b) => b.trendScore - a.trendScore);
}

export async function getTopicById(id: string): Promise<TrendingTopicRecord | null> {
  const topics = await getTrendingTopics();
  return topics.find((t) => t.id === id) ?? null;
}

export async function getPoliticalReactions(filters?: {
  topicId?: string;
  stanceGroup?: string;
  partyCode?: string;
}): Promise<PoliticalReactionItem[]> {
  const topics = await getTrendingTopics();
  let items = topics.flatMap((t) => t.reactions);
  if (filters?.topicId && filters.topicId !== 'ALL') {
    items = items.filter((r) => r.topicId === filters.topicId);
  }
  if (filters?.stanceGroup && filters.stanceGroup !== 'ALL') {
    items = items.filter((r) => r.stanceGroup === filters.stanceGroup);
  }
  if (filters?.partyCode && filters.partyCode !== 'ALL') {
    items = items.filter((r) => r.partyCode.toLowerCase() === filters.partyCode!.toLowerCase());
  }
  return items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function getNewsIngestionLogs(): SourceIngestionLogRecord[] {
  return PUBLISHER_FEEDS.map((f) => {
    const existing = ingestionHealth.get(f.id);
    if (existing) return existing;
    return {
      id: f.id,
      sourceName: f.name,
      sourceUrl: f.url,
      category: 'News RSS Wire',
      lastFetchedAt: new Date().toISOString(),
      status: 'Active',
      recordsIndexed: 0,
      note: 'Ready for live publisher RSS sync.',
    };
  });
}
