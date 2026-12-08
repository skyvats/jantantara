import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  STATES_AND_UTS,
  DISTRICTS,
  CONSTITUENCIES,
  POLITICAL_PARTIES,
  REPRESENTATIVES,
  ELECTIONS,
  CONSTITUENCY_RESULTS,
  CENSUS_OBSERVATIONS,
  DELIMITATION_SCENARIOS,
  computeDelimitationComparison,
  RURAL_GOVERNANCE_TIERS,
  URBAN_GOVERNANCE_TIERS,
  LOCAL_BODIES,
  DATA_SOURCES,
  DATA_IMPORT_RUNS,
  PIN_CODE_INDEX,
} from './server/data/indiaData.js';
import {
  buildGeoCollection,
  getRealDistrictsGeo,
  getRealLokSabhaGeo,
  resolveStateId,
} from './server/data/indiaGeo.js';
import {
  STATE_MLA_SOURCE_REGISTRY,
  getAllAssemblyRecords,
  getAssemblyById,
} from './server/data/mlaAndAssembliesData.js';
import {
  STATE_ELECTORAL_STATISTICS,
  SIR_DISTRICT_RECORDS,
  SIR_ASSEMBLY_RECORDS,
  SIR_IMPORT_LOGS,
  getSirStateRecords,
  applySirImportBatch,
} from './server/data/electionCommissionData.js';
import {
  getSansadMemberDetail,
  getSansadMembers,
  getSansadParties,
} from './server/services/sansadService.js';
import {
  getRajyaSabhaMemberDetail,
  getRajyaSabhaMembers,
  getRajyaSabhaParties,
} from './server/services/rajyaSabhaService.js';
import { handleOfficialPhotoProxy } from './server/services/photoProxy.js';
import {
  getCivicNewsFeed,
  getLatestPoliticalNews,
  getRepresentativeNews,
  getConstituencyNews,
  getTrendingTopics,
  getTopicById,
  getPoliticalReactions,
  getNewsIngestionLogs,
} from './server/services/newsFeedService.js';
import {
  getParliamentSessions,
  getParliamentBills,
  getParliamentTimeline,
  getPoliticalTimeline,
  getParliamentIngestionLog,
} from './server/services/parliamentService.js';
import {
  ELECTION_AUTHORITIES,
  ELECTION_EVENTS,
  POLITICAL_CALENDAR_EVENTS,
  HISTORICAL_ELECTION_ARCHIVE,
} from './server/data/electionIntelligenceData.js';
import {
  getLiveSyncedStateSummary,
  runLivePortalSync,
  syncStateMlasFromLiveApi,
  warmLiveMlaSyncInBackground,
} from './server/services/liveSyncService.js';
import type { DelimitationScenario, GeoLayerType, NewsFeedCategory, SearchResultItem } from './src/types/domain.js';
import { createAIRouter } from './server/routes/aiRoutes.js';
import { loadAIConfig } from './server/shared/config/aiConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Bounded Levenshtein edit distance for typo-tolerant search
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[n];
}

function scoreTypoQuery(query: string, title: string, subtitle: string, code: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const t = title.toLowerCase();
  const c = code.toLowerCase();
  const s = subtitle.toLowerCase();
  const hay = `${t} ${s} ${c}`;

  if (c === q) return 10;
  if (t.startsWith(q)) return 8;
  if (t.includes(q)) return 6;
  if (hay.includes(q)) return 4;

  if (q.length >= 3) {
    const words = t.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    for (const w of words) {
      if (w.startsWith(q.slice(0, 3)) && levenshtein(q, w.slice(0, Math.min(w.length, q.length + 2))) <= 2) {
        return 3;
      }
      if (Math.abs(w.length - q.length) <= 2 && levenshtein(q, w) <= 2) {
        return 2;
      }
    }
  }
  return 0;
}

function buildSpreadsheetXml(sheetName: string, headers: string[], rows: Array<Array<string | number | null>>): string {
  const escapeXml = (val: string | number | null) =>
    String(val ?? 'Not Available')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const headerCells = headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('');

  const bodyRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          const isNum = typeof cell === 'number' && Number.isFinite(cell);
          return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(cell)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('\n');

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${escapeXml(sheetName.slice(0, 30))}">
  <Table>
   <Row>${headerCells}</Row>
   ${bodyRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  const aiConfig = loadAIConfig();
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && aiConfig.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  warmLiveMlaSyncInBackground();

  // --- AI Intelligence & Grounded Research Endpoints (/api/v1/ai/*) ---
  app.use('/api/v1/ai', createAIRouter());

  // --- Official Media Photo Proxy (fixes Digital Sansad CORS & Referer hotlink issues) ---
  app.get('/api/v1/media/photo', handleOfficialPhotoProxy);

  // --- Live Civic & Leader News Pulse (ECI, SIR, Parliament, Leaders via Live RSS + Official Social Channels) ---
  app.get('/api/v1/news', async (req, res) => {
    const category = (typeof req.query.category === 'string' ? req.query.category : 'all') as NewsFeedCategory;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : undefined;
    const leader = typeof req.query.leader === 'string' ? req.query.leader : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 12;

    const payload = await getCivicNewsFeed({
      category,
      q,
      stateId,
      leader,
      limit: Number.isFinite(limit) ? limit : 12,
    });
    res.json({ data: payload });
  });

  app.get('/api/v1/news/latest', async (req, res) => {
    const category = (typeof req.query.category === 'string' ? req.query.category : 'all') as NewsFeedCategory;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : undefined;
    const leader = typeof req.query.leader === 'string' ? req.query.leader : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 18;

    const payload = await getLatestPoliticalNews({
      category,
      q,
      stateId,
      leader,
      limit: Number.isFinite(limit) ? limit : 18,
    });
    res.json({ data: payload });
  });

  app.get('/api/v1/news/trending', async (_req, res) => {
    const topics = await getTrendingTopics();
    res.json({ data: topics, total: topics.length });
  });

  app.get('/api/v1/news/topics', async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    let topics = await getTrendingTopics();
    if (category !== 'ALL') {
      topics = topics.filter((t) => t.category === category);
    }
    res.json({ data: topics, total: topics.length });
  });

  app.get('/api/v1/news/topics/:id', async (req, res) => {
    const topic = await getTopicById(req.params.id);
    if (!topic) {
      res.status(404).json({ error: 'Trending topic not found' });
      return;
    }
    const { items: bills } = await getParliamentBills();
    const relatedBills = bills.filter((b) => topic.relatedBillIds.includes(b.id));
    res.json({ data: { topic, relatedBills } });
  });

  app.get('/api/v1/news/representative/:id', async (req, res) => {
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : undefined;
    const payload = await getRepresentativeNews(req.params.id, stateId);
    res.json({ data: payload });
  });

  app.get('/api/v1/news/constituency/:id', async (req, res) => {
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : undefined;
    const ac = getAssemblyById(req.params.id);
    const pc = CONSTITUENCIES.find((c) => c.id === req.params.id);
    const name = ac?.name ?? pc?.name ?? req.params.id;
    const payload = await getConstituencyNews(name, stateId ?? ac?.stateId ?? pc?.stateId);
    res.json({ data: payload });
  });

  // --- Live Democracy Overview, Parliament & Reactions ---
  app.get('/api/v1/live-democracy/overview', async (_req, res) => {
    const [{ items: latestNews }, topics, { items: bills }, timeline] = await Promise.all([
      getLatestPoliticalNews({ category: 'all', limit: 18 }),
      getTrendingTopics(),
      getParliamentBills(),
      getPoliticalTimeline(),
    ]);

    const activeStatuses = new Set([
      'Polling in progress',
      'Counting scheduled',
      'Counting in progress',
      'Trends available',
      'Results partially declared',
    ]);
    const activeElections = ELECTION_EVENTS.filter((e) => activeStatuses.has(e.status));
    const upcomingElections = ELECTION_EVENTS.filter(
      (e) => e.status === 'Upcoming' || e.status === 'Polling scheduled'
    );
    const recentElections = ELECTION_EVENTS.filter(
      (e) => e.status === 'Results declared' || e.status === 'Final results verified'
    );

    res.json({
      data: {
        lastUpdated: new Date().toISOString(),
        activeElections,
        upcomingElections,
        recentElections,
        authorities: ELECTION_AUTHORITIES,
        calendarHighlights: POLITICAL_CALENDAR_EVENTS.slice(0, 6),
        latestNews,
        trendingTopics: topics,
        sessions: getParliamentSessions(),
        bills: bills.slice(0, 8),
        reactions: topics.flatMap((t) => t.reactions).slice(0, 8),
        timeline: timeline.slice(0, 10),
      },
    });
  });

  app.get('/api/v1/parliament/sessions', (_req, res) => {
    const sessions = getParliamentSessions();
    res.json({ data: sessions, total: sessions.length });
  });

  app.get('/api/v1/parliament/bills', async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const house = typeof req.query.house === 'string' ? req.query.house : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const payload = await getParliamentBills({ status, house, q });
    res.json({ data: payload });
  });

  app.get('/api/v1/parliament/timeline', async (_req, res) => {
    const items = await getParliamentTimeline();
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/reactions', async (req, res) => {
    const topicId = typeof req.query.topicId === 'string' ? req.query.topicId : undefined;
    const stanceGroup = typeof req.query.stanceGroup === 'string' ? req.query.stanceGroup : undefined;
    const partyCode = typeof req.query.partyCode === 'string' ? req.query.partyCode : undefined;
    const items = await getPoliticalReactions({ topicId, stanceGroup, partyCode });
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/political-timeline', async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : undefined;
    const items = await getPoliticalTimeline({ category, stateId });
    res.json({ data: items, total: items.length });
  });

  // --- Live Portal Sync & State MLA Registry Diagnostics ---
  app.get('/api/v1/live-sync/status', async (_req, res) => {
    const summary = await runLivePortalSync(false);
    res.json({
      data: {
        ...summary,
        syncedStates: getLiveSyncedStateSummary(),
      },
    });
  });

  app.post('/api/v1/live-sync/refresh', async (_req, res) => {
    const summary = await runLivePortalSync(true);
    res.json({
      data: {
        ...summary,
        syncedStates: getLiveSyncedStateSummary(),
      },
    });
  });

  app.get('/api/v1/mla/live-roster/:stateId', async (req, res) => {
    const result = await syncStateMlasFromLiveApi(req.params.stateId);
    const items = getAllAssemblyRecords().filter((a) => a.stateId === req.params.stateId);
    res.json({
      data: {
        sync: result,
        totalAssemblies: items.length,
        verifiedCount: items.filter((a) => a.mla.status !== 'Verification Pending').length,
        sample: items.slice(0, 20),
      },
    });
  });

  // --- Unified Relational Civic Bundle (cross-links State <-> Districts <-> PC <-> MPs <-> Assemblies <-> ECI <-> SIR <-> News) ---
  app.get('/api/v1/relations/state/:id', async (req, res) => {
    const state = STATES_AND_UTS.find((s) => s.id === req.params.id);
    if (!state) {
      res.status(404).json({ error: 'State or UT not found' });
      return;
    }
    const syncStateMap = getLiveSyncedStateSummary();
    if (!syncStateMap[state.id]) {
      await syncStateMlasFromLiveApi(state.id).catch(() => null);
    }

    const [{ members }, rs, newsPayload] = await Promise.all([
      getSansadMembers(),
      getRajyaSabhaMembers(),
      getCivicNewsFeed({ stateId: state.id, limit: 6 }),
    ]);

    const assemblies = getAllAssemblyRecords().filter((a) => a.stateId === state.id);
    const lokSabhaMps = members.filter((m) => resolveStateId(m.stateName) === state.id);
    const rajyaSabhaMps = rs.members.filter((m) => resolveStateId(m.state) === state.id);
    const { rows: delimRows } = computeDelimitationComparison('illustrative-2026-bill');
    const delimitation = delimRows.find((r) => r.stateId === state.id) ?? null;
    const electoralStats = STATE_ELECTORAL_STATISTICS.find((e) => e.stateId === state.id) ?? null;
    const sirRecord = getSirStateRecords().find((s) => s.stateId === state.id) ?? null;
    const sourceRegistry = STATE_MLA_SOURCE_REGISTRY.find((r) => r.stateId === state.id) ?? null;
    const districts = DISTRICTS.filter((d) => d.stateId === state.id);
    const localBodies = LOCAL_BODIES.filter((lb) => lb.stateId === state.id);

    res.json({
      data: {
        state,
        districts,
        lokSabhaMps,
        rajyaSabhaMps,
        assemblies,
        verifiedMlaCount: assemblies.filter((a) => a.mla.status !== 'Verification Pending').length,
        electoralStats,
        sirRecord,
        delimitation,
        localBodies,
        sourceRegistry,
        news: newsPayload.items,
      },
    });
  });

  // --- Health ---
  app.get('/api/v1/health', async (_req, res) => {
    const [{ members, source }, rs] = await Promise.all([
      getSansadMembers(),
      getRajyaSabhaMembers(),
    ]);
    const assemblies = getAllAssemblyRecords();
    res.json({
      status: 'ok',
      service: 'JANATANTRA Civic, Electoral Roll & Spatial API v2',
      statesCount: STATES_AND_UTS.length,
      lokSabhaSeats: STATES_AND_UTS.reduce((sum, s) => sum + s.lokSabhaSeats, 0),
      rajyaSabhaLoaded: rs.members.length,
      assembliesLoaded: assemblies.length,
      sansadMembersLoaded: members.length,
      sansadSource: source,
    });
  });

  // --- States & UTs ---
  app.get('/api/v1/states', (req, res) => {
    const { region, type, q } = req.query;
    let items = STATES_AND_UTS;
    if (typeof region === 'string' && region !== 'ALL') {
      items = items.filter((s) => s.region.toLowerCase() === region.toLowerCase());
    }
    if (typeof type === 'string' && type !== 'ALL') {
      items = items.filter((s) => s.type === type);
    }
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter(
        (s) =>
          s.name.toLowerCase().includes(term) ||
          s.capital.toLowerCase().includes(term) ||
          s.isoCode.toLowerCase().includes(term)
      );
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/states/:id', async (req, res) => {
    const state = STATES_AND_UTS.find((s) => s.id === req.params.id);
    if (!state) {
      res.status(404).json({ error: 'State or Union Territory not found' });
      return;
    }
    const districts = DISTRICTS.filter((d) => d.stateId === state.id);
    const constituencies = CONSTITUENCIES.filter((c) => c.stateId === state.id);
    const representatives = REPRESENTATIVES.filter((r) => r.stateId === state.id);
    const localBodies = LOCAL_BODIES.filter((lb) => lb.stateId === state.id);
    const [{ members }, rs] = await Promise.all([getSansadMembers(), getRajyaSabhaMembers()]);
    const sansadMps = members.filter((m) => resolveStateId(m.stateName) === state.id);
    const rajyaSabhaMps = rs.members.filter((m) => resolveStateId(m.state) === state.id);
    const assemblies = getAllAssemblyRecords().filter((a) => a.stateId === state.id);
    const { rows: delimRows } = computeDelimitationComparison('illustrative-2026-bill');
    const delimitation = delimRows.find((r) => r.stateId === state.id) ?? null;
    const electoralStats = STATE_ELECTORAL_STATISTICS.find((e) => e.stateId === state.id) ?? null;
    const sirRecord = getSirStateRecords().find((s) => s.stateId === state.id) ?? null;

    res.json({
      data: {
        state,
        districts,
        constituencies,
        assembliesCount: assemblies.length,
        representatives,
        localBodies,
        sansadMps,
        rajyaSabhaMps,
        delimitation,
        electoralStats,
        sirRecord,
      },
    });
  });

  app.get('/api/v1/districts', (req, res) => {
    const { stateId } = req.query;
    const items =
      typeof stateId === 'string' && stateId
        ? DISTRICTS.filter((d) => d.stateId === stateId)
        : DISTRICTS;
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/constituencies', (req, res) => {
    const { stateId, type } = req.query;
    let items = CONSTITUENCIES;
    if (typeof stateId === 'string' && stateId) {
      items = items.filter((c) => c.stateId === stateId);
    }
    if (typeof type === 'string' && type) {
      items = items.filter((c) => c.type === type);
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/constituencies/lookup', async (req, res) => {
    const pcName = typeof req.query.name === 'string' ? req.query.name : '';
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : '';
    const mpsnoParam = req.query.mpsno ? Number(req.query.mpsno) : null;

    const cleanName = pcName.replace(/\s*\(PC-\d+\)\s*$/i, '').trim().toLowerCase();
    const curated =
      CONSTITUENCIES.find(
        (c) =>
          c.name.toLowerCase() === cleanName &&
          (!stateId || c.stateId === stateId)
      ) ?? null;

    const { members } = await getSansadMembers();
    const mp =
      (mpsnoParam ? members.find((m) => m.mpsno === mpsnoParam) : null) ??
      members.find(
        (m) =>
          (m.constName || '').toLowerCase() === cleanName &&
          (!stateId || resolveStateId(m.stateName) === stateId)
      ) ??
      members.find((m) => cleanName && (m.constName || '').toLowerCase().includes(cleanName)) ??
      null;

    const targetStateId = curated?.stateId || (mp ? resolveStateId(mp.stateName) : stateId || 'in-up');
    const state = STATES_AND_UTS.find((s) => s.id === targetStateId) ?? null;
    const { rows: delimRows } = computeDelimitationComparison('illustrative-2026-bill');
    const delimitation = delimRows.find((r) => r.stateId === targetStateId) ?? null;
    const electionResult = curated
      ? CONSTITUENCY_RESULTS.find((e) => e.constituencyId === curated.id) ?? null
      : null;

    res.json({
      data: {
        name: curated?.name || pcName.replace(/\s*\(PC-\d+\)\s*$/i, '') || mp?.constName || 'Constituency',
        state,
        curated,
        sansadMp: mp,
        electionResult,
        delimitation,
      },
    });
  });

  app.get('/api/v1/constituencies/:id', async (req, res) => {
    const constituency = CONSTITUENCIES.find((c) => c.id === req.params.id);
    if (!constituency) {
      res.status(404).json({ error: 'Constituency not found' });
      return;
    }
    const representative = REPRESENTATIVES.find((r) => r.constituencyId === constituency.id) ?? null;
    const electionResult =
      CONSTITUENCY_RESULTS.find((e) => e.constituencyId === constituency.id) ?? null;
    const { members } = await getSansadMembers();
    const sansadMp =
      members.find(
        (m) =>
          (m.constName || '').toLowerCase() === constituency.name.toLowerCase() &&
          resolveStateId(m.stateName) === constituency.stateId
      ) ?? null;
    const { rows: delimRows } = computeDelimitationComparison('illustrative-2026-bill');
    const delimitation = delimRows.find((r) => r.stateId === constituency.stateId) ?? null;

    res.json({
      data: {
        constituency,
        representative,
        sansadMp,
        electionResult,
        delimitation,
      },
    });
  });

  app.get('/api/v1/constituencies/:id/electoral-statistics', (req, res) => {
    const ac = getAssemblyById(req.params.id);
    if (ac) {
      const sir = SIR_ASSEMBLY_RECORDS.find((s) => s.acId === ac.id) ?? null;
      res.json({
        data: {
          level: 'ASSEMBLY',
          id: ac.id,
          name: ac.name,
          stateName: ac.stateName,
          electoralRoll: ac.electoralRoll,
          sirSummary: sir,
        },
      });
      return;
    }
    const pc = CONSTITUENCIES.find((c) => c.id === req.params.id);
    if (pc) {
      res.json({
        data: {
          level: 'LOK_SABHA',
          id: pc.id,
          name: pc.name,
          stateName: pc.stateName,
          electors2024: pc.electors2024,
          turnout2024: pc.turnout2024,
          electionResult: CONSTITUENCY_RESULTS.find((r) => r.constituencyId === pc.id) ?? null,
        },
      });
      return;
    }
    res.status(404).json({ error: 'Constituency not found' });
  });

  // --- Digital Sansad Lok Sabha Live / Cached API Routes ---
  app.get('/api/v1/sansad/parties', async (_req, res) => {
    const parties = await getSansadParties();
    res.json({ data: parties, total: parties.length });
  });

  app.get('/api/v1/sansad/members', async (req, res) => {
    const { party, state, q, page = '1', size = '60' } = req.query;
    const { members, source } = await getSansadMembers();
    let filtered = members;

    if (typeof party === 'string' && party !== 'ALL' && party.trim()) {
      const p = party.trim().toLowerCase();
      filtered = filtered.filter(
        (m) =>
          (m.partySname || '').toLowerCase() === p ||
          (m.partyFname || '').toLowerCase() === p ||
          (m.partyFname || '').toLowerCase().includes(p)
      );
    }

    if (typeof state === 'string' && state !== 'ALL' && state.trim()) {
      const stLower = state.trim().toLowerCase();
      filtered = filtered.filter(
        (m) =>
          (m.stateName || '').toLowerCase() === stLower ||
          resolveStateId(m.stateName) === state
      );
    }

    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      filtered = filtered.filter(
        (m) =>
          (m.mpFirstLastName || '').toLowerCase().includes(term) ||
          (m.constName || '').toLowerCase().includes(term) ||
          (m.stateName || '').toLowerCase().includes(term) ||
          (m.partySname || '').toLowerCase().includes(term) ||
          (m.partyFname || '').toLowerCase().includes(term)
      );
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(600, Math.max(1, Number(size) || 60));
    const start = (pageNum - 1) * pageSize;
    const paged = filtered.slice(start, start + pageSize);

    res.json({
      data: paged,
      total: filtered.length,
      page: pageNum,
      size: pageSize,
      source,
    });
  });

  app.get('/api/v1/sansad/members/:mpsno', async (req, res) => {
    const mpsno = Number(req.params.mpsno);
    if (Number.isNaN(mpsno)) {
      res.status(400).json({ error: 'Invalid mpsno identifier' });
      return;
    }
    const detail = await getSansadMemberDetail(mpsno);
    if (!detail) {
      res.status(404).json({ error: 'Lok Sabha Member not found in Digital Sansad' });
      return;
    }
    res.json({ data: detail });
  });

  // --- Rajya Sabha Live / Cached API Routes ---
  app.get('/api/v1/rs/parties', async (_req, res) => {
    const parties = await getRajyaSabhaParties();
    res.json({ data: parties, total: parties.length });
  });

  app.get('/api/v1/rs/members', async (req, res) => {
    const { party, state, q, page = '1', size = '60' } = req.query;
    const { members, source } = await getRajyaSabhaMembers();
    let filtered = members;

    if (typeof party === 'string' && party !== 'ALL' && party.trim()) {
      const p = party.trim().toLowerCase();
      filtered = filtered.filter(
        (m) =>
          m.partyCode.toLowerCase() === p ||
          m.party.toLowerCase().includes(p)
      );
    }

    if (typeof state === 'string' && state !== 'ALL' && state.trim()) {
      const stLower = state.trim().toLowerCase();
      filtered = filtered.filter(
        (m) =>
          m.state.toLowerCase() === stLower ||
          resolveStateId(m.state) === state
      );
    }

    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      filtered = filtered.filter(
        (m) =>
          m.name.toLowerCase().includes(term) ||
          m.state.toLowerCase().includes(term) ||
          m.partyCode.toLowerCase().includes(term) ||
          m.party.toLowerCase().includes(term)
      );
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(300, Math.max(1, Number(size) || 60));
    const start = (pageNum - 1) * pageSize;

    res.json({
      data: filtered.slice(start, start + pageSize),
      total: filtered.length,
      page: pageNum,
      size: pageSize,
      source,
    });
  });

  app.get('/api/v1/rs/members/:mpsno', async (req, res) => {
    const mpsno = Number(req.params.mpsno);
    if (Number.isNaN(mpsno)) {
      res.status(400).json({ error: 'Invalid Rajya Sabha mpsno' });
      return;
    }
    const detail = await getRajyaSabhaMemberDetail(mpsno);
    if (!detail) {
      res.status(404).json({ error: 'Rajya Sabha Member not found' });
      return;
    }
    res.json({ data: detail });
  });

  // --- State MLA Source Registry & 4,182 Assembly Constituencies ---
  app.get('/api/v1/mla-sources', (_req, res) => {
    res.json({ data: STATE_MLA_SOURCE_REGISTRY, total: STATE_MLA_SOURCE_REGISTRY.length });
  });

  app.get('/api/v1/assemblies', async (req, res) => {
    const { stateId, q, verifiedOnly, category, page = '1', size = '60' } = req.query;
    if (typeof stateId === 'string' && stateId !== 'ALL' && stateId.trim()) {
      const synced = getLiveSyncedStateSummary();
      if (!synced[stateId]) {
        await syncStateMlasFromLiveApi(stateId).catch(() => null);
      }
    }
    let items = getAllAssemblyRecords();

    if (typeof stateId === 'string' && stateId !== 'ALL' && stateId.trim()) {
      items = items.filter((a) => a.stateId === stateId);
    }
    if (typeof category === 'string' && category !== 'ALL' && category.trim()) {
      items = items.filter((a) => a.category === category);
    }
    if (verifiedOnly === 'true') {
      items = items.filter((a) => a.mla.status !== 'Verification Pending');
    }
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter(
        (a) =>
          a.name.toLowerCase().includes(term) ||
          a.districtName.toLowerCase().includes(term) ||
          a.lokSabhaPcName.toLowerCase().includes(term) ||
          a.stateName.toLowerCase().includes(term) ||
          (a.mla.name && a.mla.name.toLowerCase().includes(term)) ||
          (a.mla.partyCode && a.mla.partyCode.toLowerCase().includes(term))
      );
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(300, Math.max(1, Number(size) || 60));
    const start = (pageNum - 1) * pageSize;

    res.json({
      data: items.slice(start, start + pageSize),
      total: items.length,
      verifiedCount: items.filter((a) => a.mla.status !== 'Verification Pending').length,
      page: pageNum,
      size: pageSize,
    });
  });

  app.get('/api/v1/assemblies/:id', async (req, res) => {
    let ac = getAssemblyById(req.params.id);
    if (!ac) {
      res.status(404).json({ error: 'Assembly constituency not found' });
      return;
    }
    if (ac.mla.status === 'Verification Pending' && !getLiveSyncedStateSummary()[ac.stateId]) {
      await syncStateMlasFromLiveApi(ac.stateId).catch(() => null);
      ac = getAssemblyById(req.params.id) ?? ac;
    }
    const sourceRegistry = STATE_MLA_SOURCE_REGISTRY.find((r) => r.stateId === ac.stateId) ?? null;
    const sirRecord = SIR_ASSEMBLY_RECORDS.find((s) => s.acId === ac.id) ?? null;
    const state = STATES_AND_UTS.find((s) => s.id === ac.stateId) ?? null;
    const { rows: delimRows } = computeDelimitationComparison('illustrative-2026-bill');
    const delimitation = delimRows.find((r) => r.stateId === ac.stateId) ?? null;
    const { members } = await getSansadMembers();
    const cleanPc = ac.lokSabhaPcName.replace(/\s*\((?:SC|ST)\)\s*/gi, '').trim().toLowerCase();
    const lokSabhaMp =
      members.find(
        (m) =>
          resolveStateId(m.stateName) === ac.stateId &&
          (m.constName || '').replace(/\s*\((?:SC|ST)\)\s*/gi, '').trim().toLowerCase() === cleanPc
      ) ?? null;

    res.json({
      data: {
        assembly: ac,
        state,
        sourceRegistry,
        sirRecord,
        delimitation,
        lokSabhaMp,
      },
    });
  });

  app.get('/api/v1/assemblies/:id/mla', (req, res) => {
    const ac = getAssemblyById(req.params.id);
    if (!ac) {
      res.status(404).json({ error: 'Assembly constituency not found' });
      return;
    }
    res.json({ data: ac.mla });
  });

  app.get('/api/v1/assemblies/:id/demographics', (req, res) => {
    const ac = getAssemblyById(req.params.id);
    if (!ac) {
      res.status(404).json({ error: 'Assembly constituency not found' });
      return;
    }
    res.json({ data: ac.demographics });
  });

  app.get('/api/v1/assemblies/:id/local-bodies', (req, res) => {
    const ac = getAssemblyById(req.params.id);
    if (!ac) {
      res.status(404).json({ error: 'Assembly constituency not found' });
      return;
    }
    res.json({ data: ac.localBodies });
  });

  // --- Election Commission & SIR (Special Intensive Revision) APIs ---
  app.get('/api/v1/election-commission/overview', (_req, res) => {
    const totalElectors = STATE_ELECTORAL_STATISTICS.reduce((s, r) => s + r.totalElectors, 0);
    const totalMale = STATE_ELECTORAL_STATISTICS.reduce((s, r) => s + (r.maleElectors ?? 0), 0);
    const totalFemale = STATE_ELECTORAL_STATISTICS.reduce((s, r) => s + (r.femaleElectors ?? 0), 0);
    const totalThirdGender = STATE_ELECTORAL_STATISTICS.reduce((s, r) => s + (r.thirdGenderElectors ?? 0), 0);
    const totalVotesCast = STATE_ELECTORAL_STATISTICS.reduce((s, r) => s + (r.votesCast ?? 0), 0);
    const totalBooths = STATE_ELECTORAL_STATISTICS.reduce((s, r) => s + (r.pollingBooths ?? 0), 0);
    const sirRecords = getSirStateRecords();
    const sirActiveStates = sirRecords.filter((r) => r.phase !== 'Upcoming / Not Initiated');

    res.json({
      data: {
        referenceCycle: '2024 General Election Final Roll & 2025–2026 SIR Updates',
        statesCount: STATE_ELECTORAL_STATISTICS.length,
        totalRegisteredElectors: totalElectors,
        maleElectors: totalMale,
        femaleElectors: totalFemale,
        thirdGenderElectors: totalThirdGender,
        totalVotesCast,
        nationalTurnoutPercent: Number(((totalVotesCast / totalElectors) * 100).toFixed(2)),
        totalPollingBooths: totalBooths,
        sirPhase1Count: sirRecords.filter((r) => r.phase === 'Phase I (2025)').length,
        sirPhase2Count: sirRecords.filter((r) => r.phase === 'Phase II (2025–2026)').length,
        sirActiveCount: sirActiveStates.length,
        officialRegistrationPortal: 'https://voters.eci.gov.in/',
        stateStatistics: STATE_ELECTORAL_STATISTICS,
      },
    });
  });

  app.get('/api/v1/election-commission/states', (req, res) => {
    const { region, q } = req.query;
    const stateMap = new Map(STATES_AND_UTS.map((s) => [s.id, s]));
    let items = STATE_ELECTORAL_STATISTICS;
    if (typeof region === 'string' && region !== 'ALL') {
      items = items.filter((e) => stateMap.get(e.stateId)?.region === region);
    }
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter((e) => e.stateName.toLowerCase().includes(term));
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/election-commission/constituencies', (req, res) => {
    const level = req.query.level === 'ASSEMBLY' ? 'ASSEMBLY' : 'LOK_SABHA';
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : 'ALL';
    if (level === 'ASSEMBLY') {
      let items = getAllAssemblyRecords();
      if (stateId !== 'ALL') items = items.filter((a) => a.stateId === stateId);
      res.json({
        data: items.slice(0, 120).map((a) => ({
          id: a.id,
          code: `AC-${a.acNo}`,
          name: a.name,
          stateId: a.stateId,
          stateName: a.stateName,
          districtName: a.districtName,
          totalElectors: a.electoralRoll.totalElectors,
          maleElectors: a.electoralRoll.maleElectors,
          femaleElectors: a.electoralRoll.femaleElectors,
          pollingBooths: a.electoralRoll.pollingStationsCount,
          turnoutPercent: a.electoralRoll.turnoutPercent,
          sourceName: a.electoralRoll.sourceName,
        })),
        total: items.length,
      });
      return;
    }

    let pcs = CONSTITUENCIES.filter((c) => c.type === 'LOK_SABHA');
    if (stateId !== 'ALL') pcs = pcs.filter((c) => c.stateId === stateId);
    res.json({
      data: pcs.map((c) => ({
        id: c.id,
        code: c.eciCode,
        name: c.name,
        stateId: c.stateId,
        stateName: c.stateName,
        totalElectors: c.electors2024,
        turnoutPercent: c.turnout2024,
        category: c.category,
      })),
      total: pcs.length,
    });
  });

  app.get('/api/v1/sir/overview', (_req, res) => {
    const records = getSirStateRecords();
    const published = records.filter((r) => r.netChange !== null);
    const totalPre = published.reduce((s, r) => s + (r.preSirElectors ?? 0), 0);
    const totalFinal = published.reduce((s, r) => s + (r.finalElectors ?? 0), 0);
    const totalNet = published.reduce((s, r) => s + (r.netChange ?? 0), 0);

    res.json({
      data: {
        formulaBanner: 'Net Roll Change = (Additions & Restorations via Form 6 / Claims) − (Draft Omissions & Post-Adjudication Deletions)',
        phase1States: records.filter((r) => r.phase === 'Phase I (2025)').length,
        phase2States: records.filter((r) => r.phase === 'Phase II (2025–2026)').length,
        publishedStatesCount: published.length,
        aggregatePreSirPublished: totalPre,
        aggregateFinalPublished: totalFinal,
        aggregateNetDeltaPublished: totalNet,
        aggregateNetPercentPublished: totalPre ? Number(((totalNet / totalPre) * 100).toFixed(2)) : null,
        states: records,
        importLogs: SIR_IMPORT_LOGS,
      },
    });
  });

  app.get('/api/v1/sir/states', (req, res) => {
    const { phase, q } = req.query;
    let items = getSirStateRecords();
    if (typeof phase === 'string' && phase !== 'ALL') {
      items = items.filter((r) => r.phase === phase);
    }
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter((r) => r.stateName.toLowerCase().includes(term));
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/sir/districts', (req, res) => {
    const { stateId } = req.query;
    let items = SIR_DISTRICT_RECORDS;
    if (typeof stateId === 'string' && stateId !== 'ALL') {
      items = items.filter((d) => d.stateId === stateId);
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/sir/assemblies', (req, res) => {
    const { stateId } = req.query;
    let items = SIR_ASSEMBLY_RECORDS;
    if (typeof stateId === 'string' && stateId !== 'ALL') {
      items = items.filter((a) => a.stateId === stateId);
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/sir/categories', (_req, res) => {
    const records = getSirStateRecords();
    res.json({
      data: records.map((r) => ({
        stateId: r.stateId,
        stateName: r.stateName,
        phase: r.phase,
        draftOmissions: r.draftOmissions,
        claimsForm6Additions: r.claimsForm6Additions,
        netChange: r.netChange,
        deletionCategories: r.deletionCategories,
      })),
    });
  });

  app.post('/api/v1/sir/import', (req, res) => {
    const body = req.body as { rows?: unknown };
    if (!body || !Array.isArray(body.rows) || body.rows.length === 0 || body.rows.length > 50) {
      res.status(400).json({ error: 'Provide a valid non-empty array of SIR state rows (max 50 rows).' });
      return;
    }
    const cleanRows = body.rows
      .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
      .map((r) => ({
        stateId: typeof r.stateId === 'string' ? r.stateId.trim() : '',
        preSirElectors: typeof r.preSirElectors === 'number' ? r.preSirElectors : null,
        draftElectors: typeof r.draftElectors === 'number' ? r.draftElectors : null,
        draftOmissions: typeof r.draftOmissions === 'number' ? r.draftOmissions : null,
        claimsForm6Additions: typeof r.claimsForm6Additions === 'number' ? r.claimsForm6Additions : null,
        finalElectors: typeof r.finalElectors === 'number' ? r.finalElectors : null,
        sourceName: typeof r.sourceName === 'string' ? r.sourceName : undefined,
        referenceDate: typeof r.referenceDate === 'string' ? r.referenceDate : undefined,
      }));
    const result = applySirImportBatch(cleanRows);
    res.json({ data: result });
  });

  // --- Curated Representatives, Parties, Elections, Demographics ---
  app.get('/api/v1/representatives', (req, res) => {
    const { chamber, party, stateId, status, q } = req.query;
    let items = REPRESENTATIVES;
    if (typeof chamber === 'string' && chamber !== 'ALL') {
      items = items.filter((r) => r.chamber === chamber);
    }
    if (typeof party === 'string' && party !== 'ALL') {
      items = items.filter((r) => r.partyCode === party);
    }
    if (typeof stateId === 'string' && stateId !== 'ALL') {
      items = items.filter((r) => r.stateId === stateId);
    }
    if (typeof status === 'string' && status !== 'ALL') {
      items = items.filter((r) => r.status === status);
    }
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter(
        (r) =>
          r.fullName.toLowerCase().includes(term) ||
          r.officeTitle.toLowerCase().includes(term) ||
          (r.constituencyName && r.constituencyName.toLowerCase().includes(term)) ||
          r.stateName.toLowerCase().includes(term)
      );
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/representatives/:id', (req, res) => {
    const rep = REPRESENTATIVES.find((r) => r.personId === req.params.id);
    if (!rep) {
      res.status(404).json({ error: 'Representative record not found' });
      return;
    }
    res.json({ data: rep });
  });

  app.get('/api/v1/parties', (_req, res) => {
    res.json({ data: POLITICAL_PARTIES, total: POLITICAL_PARTIES.length });
  });

  app.get('/api/v1/elections', (req, res) => {
    const { type } = req.query;
    const items =
      typeof type === 'string' && type !== 'ALL'
        ? ELECTIONS.filter((e) => e.type === type)
        : ELECTIONS;
    res.json({ data: items, constituencyResults: CONSTITUENCY_RESULTS });
  });

  // --- Multi-Level Election Intelligence & Historical Archive (static routes BEFORE :id!) ---
  app.get('/api/v1/elections/active', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    const activeStatuses = new Set([
      'Polling in progress',
      'Counting scheduled',
      'Counting in progress',
      'Trends available',
      'Results partially declared',
    ]);
    let items = ELECTION_EVENTS.filter((e) => activeStatuses.has(e.status));
    if (category !== 'ALL') {
      items = items.filter((e) => e.category === category);
    }
    res.json({ data: items, total: items.length, checkedAt: new Date().toISOString() });
  });

  app.get('/api/v1/elections/upcoming', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    let items = ELECTION_EVENTS.filter(
      (e) => e.status === 'Upcoming' || e.status === 'Polling scheduled'
    );
    if (category !== 'ALL') {
      items = items.filter((e) => e.category === category);
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/elections/recent-results', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    let items = ELECTION_EVENTS.filter(
      (e) =>
        e.status === 'Results declared' ||
        e.status === 'Final results verified' ||
        e.status === 'Results partially declared'
    );
    if (category !== 'ALL') {
      items = items.filter((e) => e.category === category);
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/elections/authorities', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    let items = ELECTION_AUTHORITIES;
    if (category !== 'ALL') {
      items = items.filter((a) => a.category === category);
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/elections/history', (req, res) => {
    const level = typeof req.query.level === 'string' ? req.query.level : 'ALL';
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : 'ALL';
    const party = typeof req.query.party === 'string' ? req.query.party.trim().toLowerCase() : '';
    let items = HISTORICAL_ELECTION_ARCHIVE;
    if (level !== 'ALL') {
      items = items.filter((h) => h.level === level);
    }
    if (stateId !== 'ALL') {
      items = items.filter((h) => h.stateId === stateId);
    }
    if (party) {
      items = items.filter(
        (h) =>
          h.winningPartyCode.toLowerCase().includes(party) ||
          h.partyBreakdown.some((p) => p.partyCode.toLowerCase().includes(party))
      );
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/elections/calendar', (req, res) => {
    const eventType = typeof req.query.eventType === 'string' ? req.query.eventType : 'ALL';
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : 'ALL';
    let items = POLITICAL_CALENDAR_EVENTS;
    if (eventType !== 'ALL') {
      items = items.filter((c) => c.eventType === eventType);
    }
    if (stateId !== 'ALL') {
      items = items.filter((c) => c.stateId === stateId || c.stateId === null);
    }
    res.json({ data: items, total: items.length });
  });

  app.get('/api/v1/elections/:id', (req, res) => {
    const election = ELECTION_EVENTS.find((e) => e.id === req.params.id);
    if (!election) {
      res.status(404).json({ error: 'Election event not found' });
      return;
    }
    const authority = ELECTION_AUTHORITIES.find((a) => a.id === election.authorityId) ?? null;
    res.json({ data: { election, authority } });
  });

  app.get('/api/v1/elections/:id/results', (req, res) => {
    const election = ELECTION_EVENTS.find((e) => e.id === req.params.id);
    if (!election) {
      res.status(404).json({ error: 'Election event not found' });
      return;
    }
    res.json({
      data: {
        electionId: election.id,
        status: election.status,
        verificationStatus: election.verificationStatus,
        lastUpdated: election.lastUpdated,
        partyTallies: election.partyTallies,
        constituencyResults: election.constituencyResults,
      },
    });
  });

  app.get('/api/v1/elections/:id/timeline', (req, res) => {
    const election = ELECTION_EVENTS.find((e) => e.id === req.params.id);
    if (!election) {
      res.status(404).json({ error: 'Election event not found' });
      return;
    }
    res.json({ data: election.timeline });
  });

  app.get('/api/v1/demographics', (req, res) => {
    const { region } = req.query;
    const states =
      typeof region === 'string' && region !== 'ALL'
        ? STATES_AND_UTS.filter((s) => s.region === region)
        : STATES_AND_UTS;
    res.json({
      nationalObservations: CENSUS_OBSERVATIONS,
      stateMetrics: states,
    });
  });

  // --- Delimitation Endpoints (2026 Second Bill 824 LS + 50% Assemblies + 2027 Counterfactual) ---
  app.get('/api/v1/delimitation/scenarios', (_req, res) => {
    res.json({ data: DELIMITATION_SCENARIOS });
  });

  app.get('/api/v1/delimitation/comparison', (req, res) => {
    const scenarioId = (req.query.scenario as DelimitationScenario['id']) || 'illustrative-2026-bill';
    const customSeatsRaw = req.query.totalSeats ? Number(req.query.totalSeats) : undefined;
    const customSeats =
      customSeatsRaw && !Number.isNaN(customSeatsRaw) ? customSeatsRaw : undefined;
    const result = computeDelimitationComparison(scenarioId, customSeats);
    res.json({ data: result });
  });

  app.get('/api/v1/delimitation/states', (_req, res) => {
    const result = computeDelimitationComparison('illustrative-2026-bill');
    res.json({ data: result.rows, scenario: result.scenario });
  });

  app.get('/api/v1/delimitation/assemblies', (_req, res) => {
    const result = computeDelimitationComparison('illustrative-2026-bill');
    const assemblyRows = result.rows
      .filter((r) => r.currentAssemblySeats !== null)
      .map((r) => ({
        stateId: r.stateId,
        stateName: r.stateName,
        currentAssemblySeats: r.currentAssemblySeats,
        proposedAssemblySeats: r.proposedAssemblySeats,
        increase: (r.proposedAssemblySeats ?? 0) - (r.currentAssemblySeats ?? 0),
        womenReservedAssembly33: r.womenReservedAssembly33,
      }));
    res.json({
      data: assemblyRows,
      totals: {
        currentAssemblyTotal: assemblyRows.reduce((s, r) => s + (r.currentAssemblySeats ?? 0), 0),
        proposedAssemblyTotal: assemblyRows.reduce((s, r) => s + (r.proposedAssemblySeats ?? 0), 0),
        womenReservedTotal: assemblyRows.reduce((s, r) => s + (r.womenReservedAssembly33 ?? 0), 0),
      },
    });
  });

  // --- Local Bodies ---
  app.get('/api/v1/local-bodies', (req, res) => {
    const { category, stateId } = req.query;
    let items = LOCAL_BODIES;
    if (typeof category === 'string' && category !== 'ALL') {
      items = items.filter((lb) => lb.category === category);
    }
    if (typeof stateId === 'string' && stateId !== 'ALL') {
      items = items.filter((lb) => lb.stateId === stateId);
    }
    res.json({
      ruralTiers: RURAL_GOVERNANCE_TIERS,
      urbanTiers: URBAN_GOVERNANCE_TIERS,
      records: items,
    });
  });

  // --- Geospatial Vector Boundaries (States, 543 LS PCs, 760 Districts, 4,182 ACs scoped by State) ---
  app.get('/api/v1/geo/boundaries', async (req, res) => {
    const layer = (req.query.layer as GeoLayerType) || 'states';
    const stateId = typeof req.query.stateId === 'string' ? req.query.stateId : undefined;
    const { members } = await getSansadMembers();
    const assemblies = layer === 'assembly' ? getAllAssemblyRecords() : [];
    const geo = buildGeoCollection(layer, STATES_AND_UTS, members, assemblies, stateId);
    res.json(geo);
  });

  app.get('/api/v1/observatory/sources', (_req, res) => {
    res.json({ data: DATA_SOURCES });
  });

  app.get('/api/v1/observatory/imports', (_req, res) => {
    res.json({ data: [...SIR_IMPORT_LOGS, ...DATA_IMPORT_RUNS] });
  });

  app.get('/api/v1/observatory/ingestion', (_req, res) => {
    const authorityLogs = ELECTION_AUTHORITIES.slice(0, 6).map((auth) => ({
      id: `ing-${auth.id}`,
      sourceName: auth.name,
      sourceUrl: auth.resultsPortalUrl,
      category: 'Election Authority' as const,
      lastFetchedAt: new Date().toISOString(),
      status: 'Active' as const,
      recordsIndexed: ELECTION_EVENTS.filter((e) => e.authorityId === auth.id).length,
      note: auth.refreshIntervalLabel,
    }));
    res.json({
      data: [...authorityLogs, getParliamentIngestionLog(), ...getNewsIngestionLogs()],
    });
  });

  // --- Typo-Tolerant Global Search Across All Civic Entities ---
  app.get('/api/v1/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';

    const [{ members }, rs] = await Promise.all([getSansadMembers(), getRajyaSabhaMembers()]);
    const allPcs = getRealLokSabhaGeo(STATES_AND_UTS, members).features;
    const allDists = getRealDistrictsGeo(STATES_AND_UTS).features;
    const allAcs = getAllAssemblyRecords();

    const index: SearchResultItem[] = [
      ...STATES_AND_UTS.map((s) => ({
        id: `sr-${s.id}`,
        title: s.name,
        subtitle: `${s.type === 'STATE' ? 'State' : 'Union Territory'} · ${s.lokSabhaSeats} LS · ${s.assemblySeats ?? 0} AC · Capital: ${s.capital}`,
        category: 'State / UT' as const,
        code: s.isoCode,
        targetModule: 'political-map' as const,
        entityId: s.id,
        stateId: s.id,
      })),
      ...allPcs.map((f) => ({
        id: `sr-geopc-${f.properties.id}`,
        title: f.properties.name,
        subtitle: `${f.properties.stateName} · MP: ${f.properties.mpName ?? 'N/A'} (${f.properties.winningParty ?? 'N/A'})`,
        category: 'Lok Sabha PC' as const,
        code: f.properties.code,
        targetModule: 'political-map' as const,
        entityId: f.properties.id,
        stateId: f.properties.stateId,
      })),
      ...allAcs.map((a) => ({
        id: `sr-ac-${a.id}`,
        title: `${a.name} (AC-${String(a.acNo).padStart(2, '0')})`,
        subtitle: `${a.stateName} · ${a.districtName} Dist · MLA: ${a.mla.name ?? 'Verification Pending'}${a.mla.partyCode ? ` (${a.mla.partyCode})` : ''}`,
        category: 'Assembly AC' as const,
        code: `AC-${a.acNo}`,
        targetModule: 'assembly-detail' as const,
        entityId: a.id,
        stateId: a.stateId,
        acId: a.id,
      })),
      ...allAcs
        .filter((a) => a.mla.name)
        .map((a) => ({
          id: `sr-mla-${a.id}`,
          title: `${a.mla.name} (MLA)`,
          subtitle: `${a.name} Assembly (${a.stateName}) · ${a.mla.partyName ?? a.mla.partyCode ?? ''}`,
          category: 'MLA' as const,
          code: a.mla.partyCode || 'MLA',
          targetModule: 'assembly-detail' as const,
          entityId: a.id,
          stateId: a.stateId,
          acId: a.id,
        })),
      ...allDists.map((f) => ({
        id: `sr-geodt-${f.properties.id}`,
        title: `${f.properties.name} (District)`,
        subtitle: `${f.properties.stateName} · Administrative District`,
        category: 'District' as const,
        code: f.properties.code,
        targetModule: 'political-map' as const,
        entityId: f.properties.id,
        stateId: f.properties.stateId,
      })),
      ...members.map((m) => ({
        id: `sr-mp-${m.mpsno}`,
        title: m.mpFirstLastName,
        subtitle: `Lok Sabha MP · ${m.constName} (${m.stateName}) · ${m.partyFname}`,
        category: 'Representative' as const,
        code: m.partySname || 'IND',
        targetModule: 'representatives' as const,
        entityId: String(m.mpsno),
        stateId: resolveStateId(m.stateName),
      })),
      ...rs.members.map((m) => ({
        id: `sr-rs-${m.mpsno}`,
        title: `${m.name} (Rajya Sabha)`,
        subtitle: `Rajya Sabha MP · ${m.state} · ${m.party}`,
        category: 'Rajya Sabha MP' as const,
        code: m.partyCode || 'IND',
        targetModule: 'representatives' as const,
        entityId: String(m.mpsno),
        stateId: resolveStateId(m.state),
      })),
      ...POLITICAL_PARTIES.map((p) => ({
        id: `sr-${p.id}`,
        title: `${p.name} (${p.code})`,
        subtitle: `${p.recognition} · 2024 LS Seats: ${p.lokSabha2024Seats ?? 'Not Available'}`,
        category: 'Political Party' as const,
        code: p.code,
        targetModule: 'elections' as const,
        entityId: p.id,
      })),
      ...LOCAL_BODIES.map((lb) => ({
        id: `sr-${lb.id}`,
        title: lb.name,
        subtitle: `${lb.bodyType} · ${lb.stateName} · ${lb.wardsOrGpCount ?? 'N/A'} Wards/GPs`,
        category: 'Local Body' as const,
        code: lb.lgdCode,
        targetModule: 'local-governance' as const,
        entityId: lb.id,
        stateId: lb.stateId,
      })),
      ...PIN_CODE_INDEX.map((p) => ({
        id: `sr-pin-${p.pin}`,
        title: `PIN ${p.pin} — ${p.area}`,
        subtitle: `${p.stateName} · Maps to Lok Sabha PC`,
        category: 'PIN Code' as const,
        code: p.pin,
        targetModule: 'political-map' as const,
        entityId: p.constituencyId,
        stateId: p.stateId,
      })),
    ];

    let filtered = index;
    if (category && category !== 'ALL') {
      filtered = filtered.filter((item) => item.category === category);
    }
    if (q) {
      filtered = filtered
        .map((item) => ({
          item,
          score: scoreTypoQuery(q, item.title, item.subtitle, item.code),
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.item);
    }

    res.json({ data: filtered.slice(0, 30), total: filtered.length });
  });

  // --- Multi-Format Open Exports (CSV, Excel .xls, GeoJSON) ---
  app.get('/api/v1/export/:dataset', async (req, res) => {
    const dataset = req.params.dataset;

    if (dataset === 'states-csv') {
      const header = 'id,lgd_code,iso_code,name,type,region,capital,lok_sabha_seats,rajya_sabha_seats,assembly_seats,districts_count,population_2011,literacy_rate_2011,sex_ratio_2011\n';
      const rows = STATES_AND_UTS.map((s) =>
        [
          s.id,
          s.lgdCode,
          s.isoCode,
          `"${s.name}"`,
          s.type,
          s.region,
          `"${s.capital}"`,
          s.lokSabhaSeats,
          s.rajyaSabhaSeats,
          s.assemblySeats ?? 'Not Available',
          s.districtsCount,
          s.population2011,
          s.literacyRate2011 ?? 'Not Available',
          s.sexRatio2011 ?? 'Not Available',
        ].join(',')
      ).join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-states-uts.csv"');
      res.send(header + rows);
      return;
    }

    if (dataset === 'states-xls') {
      const xml = buildSpreadsheetXml(
        'India States & UTs',
        ['State/UT', 'ISO', 'LGD Code', 'Type', 'Region', 'Capital', 'Lok Sabha', 'Rajya Sabha', 'Assembly', 'Population 2011', 'Literacy %', 'Sex Ratio'],
        STATES_AND_UTS.map((s) => [
          s.name,
          s.isoCode,
          s.lgdCode,
          s.type,
          s.region,
          s.capital,
          s.lokSabhaSeats,
          s.rajyaSabhaSeats,
          s.assemblySeats,
          s.population2011,
          s.literacyRate2011,
          s.sexRatio2011,
        ])
      );
      res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-states-uts.xls"');
      res.send(xml);
      return;
    }

    if (dataset === 'delimitation-csv' || dataset === 'delimitation-xls') {
      const { rows: delimRows } = computeDelimitationComparison('illustrative-2026-bill');
      if (dataset === 'delimitation-xls') {
        const xml = buildSpreadsheetXml(
          'Delimitation 2026 Bill (824)',
          ['State/UT', 'Region', 'Current LS', '2026 Bill LS (50%)', 'Current Assembly', '2026 Bill Assembly', 'Women 33% LS', '2027 Projected (821)', 'Pop 2011'],
          delimRows.map((r) => [
            r.stateName,
            r.region,
            r.currentSeats,
            r.proposedSeats,
            r.currentAssemblySeats,
            r.proposedAssemblySeats,
            r.womenReservedLokSabha33,
            r.projected2027ProportionalSeats,
            r.population2011,
          ])
        );
        res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="janatantra-delimitation-2026.xls"');
        res.send(xml);
        return;
      }

      const header = 'state_id,state_name,region,population_2011,current_ls,proposed_2026_ls,current_assembly,proposed_assembly,women_33_ls,projected_2027_821,existing_share_pct,proposed_share_pct\n';
      const body = delimRows
        .map((r) =>
          [
            r.stateId,
            `"${r.stateName}"`,
            r.region,
            r.population2011,
            r.currentSeats,
            r.proposedSeats,
            r.currentAssemblySeats ?? 'N/A',
            r.proposedAssemblySeats ?? 'N/A',
            r.womenReservedLokSabha33,
            r.projected2027ProportionalSeats ?? 'N/A',
            r.existingSharePercent,
            r.proposedSharePercent,
          ].join(',')
        )
        .join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-delimitation-2026.csv"');
      res.send(header + body);
      return;
    }

    if (dataset === 'ec-states-csv' || dataset === 'ec-states-xls') {
      if (dataset === 'ec-states-xls') {
        const xml = buildSpreadsheetXml(
          'ECI State Electors 2024',
          ['State/UT', 'Total Electors', 'Male Electors', 'Female Electors', 'Third Gender', 'Votes Cast', 'Turnout %', 'Polling Booths', 'Source'],
          STATE_ELECTORAL_STATISTICS.map((e) => [
            e.stateName,
            e.totalElectors,
            e.maleElectors,
            e.femaleElectors,
            e.thirdGenderElectors,
            e.votesCast,
            e.turnoutPercent,
            e.pollingBooths,
            e.sourceName,
          ])
        );
        res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="janatantra-eci-state-electors.xls"');
        res.send(xml);
        return;
      }

      const header = 'state_id,state_name,total_electors,male_electors,female_electors,third_gender_electors,votes_cast,turnout_percent,polling_booths,source\n';
      const body = STATE_ELECTORAL_STATISTICS.map((e) =>
        [
          e.stateId,
          `"${e.stateName}"`,
          e.totalElectors,
          e.maleElectors ?? 'Not Available',
          e.femaleElectors ?? 'Not Available',
          e.thirdGenderElectors ?? 'Not Available',
          e.votesCast ?? 'Not Available',
          e.turnoutPercent ?? 'Not Available',
          e.pollingBooths ?? 'Not Available',
          `"${e.sourceName}"`,
        ].join(',')
      ).join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-eci-state-electors.csv"');
      res.send(header + body);
      return;
    }

    if (dataset === 'sir-csv' || dataset === 'sir-xls') {
      const records = getSirStateRecords();
      if (dataset === 'sir-xls') {
        const xml = buildSpreadsheetXml(
          'ECI SIR 2025-2026',
          ['State/UT', 'Phase', 'Status', 'Pre-SIR Roll', 'Draft Omissions', 'Claims/Form 6', 'Final Roll', 'Net Change', 'Net %', 'Source'],
          records.map((r) => [
            r.stateName,
            r.phase,
            r.status,
            r.preSirElectors,
            r.draftOmissions,
            r.claimsForm6Additions,
            r.finalElectors,
            r.netChange,
            r.netChangePercent,
            r.sourceName,
          ])
        );
        res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="janatantra-sir-2025-2026.xls"');
        res.send(xml);
        return;
      }

      const header = 'state_id,state_name,phase,status,pre_sir_electors,draft_omissions,claims_form6_additions,final_electors,net_change,net_change_pct,source\n';
      const body = records
        .map((r) =>
          [
            r.stateId,
            `"${r.stateName}"`,
            `"${r.phase}"`,
            `"${r.status}"`,
            r.preSirElectors ?? 'Not Available',
            r.draftOmissions ?? 'Not Available',
            r.claimsForm6Additions ?? 'Not Available',
            r.finalElectors ?? 'Not Available',
            r.netChange ?? 'Not Available',
            r.netChangePercent ?? 'Not Available',
            `"${r.sourceName}"`,
          ].join(',')
        )
        .join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-sir-2025-2026.csv"');
      res.send(header + body);
      return;
    }

    if (dataset === 'states-geojson') {
      const { members } = await getSansadMembers();
      const geo = buildGeoCollection('states', STATES_AND_UTS, members);
      res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-india-states.geojson"');
      res.send(JSON.stringify(geo, null, 2));
      return;
    }

    if (dataset === 'election-history-csv' || dataset === 'election-history-xls') {
      if (dataset === 'election-history-xls') {
        const xml = buildSpreadsheetXml(
          'India Election Archive 1951-2025',
          ['Cycle', 'Year', 'Level', 'Geography', 'Total Seats', 'Turnout %', 'Winner', 'Winner Seats', 'Runner Up', 'Runner Up Seats', 'Coverage', 'Source'],
          HISTORICAL_ELECTION_ARCHIVE.map((h) => [
            h.cycleLabel,
            h.year,
            h.level,
            h.stateName,
            h.totalSeats,
            h.turnoutPercent,
            h.winningPartyCode,
            h.winningPartySeats,
            h.runnerUpPartyCode,
            h.runnerUpSeats,
            h.machineReadableCoverage,
            h.sourceName,
          ])
        );
        res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="janatantra-election-history.xls"');
        res.send(xml);
        return;
      }

      const header = 'id,year,cycle_label,level,state_name,total_seats,turnout_percent,winning_party,winning_seats,runner_up_party,runner_up_seats,coverage,source\n';
      const body = HISTORICAL_ELECTION_ARCHIVE.map((h) =>
        [
          h.id,
          h.year,
          `"${h.cycleLabel}"`,
          h.level,
          `"${h.stateName}"`,
          h.totalSeats,
          h.turnoutPercent ?? 'Not Available',
          h.winningPartyCode,
          h.winningPartySeats,
          h.runnerUpPartyCode,
          h.runnerUpSeats,
          `"${h.machineReadableCoverage}"`,
          `"${h.sourceName}"`,
        ].join(',')
      ).join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-election-history.csv"');
      res.send(header + body);
      return;
    }

    if (dataset === 'election-history-json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-election-archive.json"');
      res.send(JSON.stringify({ events: ELECTION_EVENTS, archive: HISTORICAL_ELECTION_ARCHIVE }, null, 2));
      return;
    }

    if (dataset === 'bills-csv') {
      const { items: bills } = await getParliamentBills();
      const header = 'id,title,ministry,house_introduced,status,lok_sabha_status,rajya_sabha_status,source_url\n';
      const body = bills
        .map((b) =>
          [
            b.id,
            `"${b.title.replace(/"/g, '""')}"`,
            `"${b.ministry}"`,
            b.houseIntroduced,
            b.status,
            `"${b.lokSabhaStatus}"`,
            `"${b.rajyaSabhaStatus}"`,
            b.officialPdfOrPageUrl,
          ].join(',')
        )
        .join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="janatantra-parliament-bills-2026.csv"');
      res.send(header + body);
      return;
    }

    res.status(404).json({ error: 'Unknown export dataset' });
  });

  app.get('/api/v1/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'JANATANTRA — Indian Democracy Explorer REST API',
        version: '3.0.0',
        description:
          'Civic, Live Democracy & Multi-Level Election Intelligence, Historical Archive (1951–2026), Digital Sansad LS/RS MPs + Official Photo Proxy, 4,182 Assembly Constituencies & MLAs, ECI Electoral Statistics, SIR Tracker, PRS Parliament Bills, Trending Topics, Spatial GeoJSON, Census 2011, and 2026 Delimitation API.',
      },
      paths: {
        '/api/v1/live-democracy/overview': { get: { summary: 'Live Democracy overview (active/upcoming elections, trending topics, parliament, reactions, timeline)' } },
        '/api/v1/elections/active': { get: { summary: 'Ongoing counting & active multi-level elections across ECI and State Election Commissions' } },
        '/api/v1/elections/upcoming': { get: { summary: 'Scheduled upcoming elections across National, State, UT, Autonomous Council & Local Bodies' } },
        '/api/v1/elections/recent-results': { get: { summary: 'Recently declared and final certified election results' } },
        '/api/v1/elections/authorities': { get: { summary: 'Official Election Authorities (ECI, SECs, UT, Autonomous Councils, DEO/RO)' } },
        '/api/v1/elections/history': { get: { summary: 'Historical Election Archive (1st–18th Lok Sabha 1951–2024 + State/Council/ULB)' } },
        '/api/v1/elections/calendar': { get: { summary: 'Political & Electoral Event Calendar (Confirmed & Tentative)' } },
        '/api/v1/elections/{id}': { get: { summary: 'Detailed multi-section Election Record including party tallies & constituency table' } },
        '/api/v1/news/latest': { get: { summary: 'Latest political & civic RSS headlines with publisher thumbnails' } },
        '/api/v1/news/trending': { get: { summary: 'Multi-source clustered trending political topics' } },
        '/api/v1/news/topics/{id}': { get: { summary: 'Detailed neutral Topic Explorer with official notes, reactions, bills & timeline' } },
        '/api/v1/news/representative/{id}': { get: { summary: 'Representative-linked live news feed' } },
        '/api/v1/news/constituency/{id}': { get: { summary: 'Constituency-linked live news feed' } },
        '/api/v1/parliament/sessions': { get: { summary: 'Parliamentary sessions including Dec 2026 Winter Session' } },
        '/api/v1/parliament/bills': { get: { summary: 'Live PRS BillTrack legislative lifecycle tracker' } },
        '/api/v1/parliament/timeline': { get: { summary: 'Chronological Parliamentary & legislative activity timeline' } },
        '/api/v1/reactions': { get: { summary: 'Attributed multi-perspective political reactions & official statements' } },
        '/api/v1/political-timeline': { get: { summary: 'Combined chronological Indian political events timeline' } },
        '/api/v1/media/photo': { get: { summary: 'Referer-safe & allowlisted proxy for official sansad.in portraits' } },
        '/api/v1/sansad/members': { get: { summary: 'List all 18th Lok Sabha MPs' } },
        '/api/v1/rs/members': { get: { summary: 'List all 244 sitting Rajya Sabha MPs' } },
        '/api/v1/assemblies': { get: { summary: 'List all 4,182 Assembly Constituencies with MLA & demographic profiles' } },
        '/api/v1/election-commission/overview': { get: { summary: 'All-India Registered Electors vs Votes Cast & Polling Booths' } },
        '/api/v1/sir/overview': { get: { summary: 'Special Intensive Revision (SIR) Phase I & Phase II Tracker' } },
        '/api/v1/delimitation/states': { get: { summary: 'Delimitation (Second) Bill 2026 (543 -> 824 LS + 50% Assemblies + 2027 Counterfactual)' } },
        '/api/v1/geo/boundaries': { get: { summary: 'Real GeoJSON boundary layers (states, lok_sabha, districts, assembly)' } },
        '/api/v1/search': { get: { summary: 'Typo-tolerant search across States, 543 PCs, 4,182 ACs, 760 Districts, MPs, MLAs & PIN codes' } },
        '/api/v1/ai/status': { get: { summary: 'AI provider health, model configuration, and daily quota status' } },
        '/api/v1/ai/chat': { post: { summary: 'Ask Janatantra grounded civic intelligence assistant with tool calling & citations' } },
        '/api/v1/ai/analyze/election': { post: { summary: 'Deterministic Election Analyst paired with AI interpretation' } },
        '/api/v1/ai/summarize/news': { post: { summary: 'Cached political news summarisation & topic intelligence' } },
        '/api/v1/ai/explain/document': { post: { summary: 'Untrusted legislative/official document explanation with section citations' } },
        '/api/v1/ai/map/query': { post: { summary: 'Validated GeoJSON map filter and highlight assistant' } },
        '/api/v1/ai/research': { post: { summary: 'Comparative state, delimitation, and electoral research workflow' } },
      },
    });
  });

  // --- Vite / Static Frontend Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JANATANTRA server listening on http://localhost:${PORT}`);
  });
}

startServer();
