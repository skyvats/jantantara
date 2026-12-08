import type {
  AssemblyConstituencyRecord,
  CensusObservation,
  Constituency,
  ConstituencyElectionResult,
  DataImportRun,
  DataSourceProvenance,
  DelimitationScenario,
  DelimitationStateRow,
  DistrictUnit,
  ElectionSummary,
  GeoFeatureCollection,
  GeoLayerType,
  LocalBodyRecord,
  LocalGovernanceTier,
  PoliticalParty,
  RajyaSabhaMemberDetail,
  RajyaSabhaMemberSummary,
  RepresentativeProfile,
  SansadMemberDetail,
  SansadMemberSummary,
  SansadPartySummary,
  SearchResultItem,
  SirAssemblyRecord,
  SirDistrictRecord,
  SirStateRecord,
  StateElectoralStatistics,
  StateMlaSourceRegistry,
  StateUnit,
  CivicNewsItem,
  OfficialSocialChannel,
  LivePortalStatus,
  NewsFeedCategory,
  ElectionAuthority,
  ElectionEventRecord,
  PoliticalCalendarEvent,
  HistoricalElectionArchiveRow,
  TrendingTopicRecord,
  ParliamentarySessionRecord,
  ParliamentBillRecord,
  PoliticalReactionItem,
  PoliticalTimelineEvent,
  SourceIngestionLogRecord,
} from '../types/domain';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const targetUrl = url.startsWith('http://') || url.startsWith('https://') ? url : `${API_BASE}${url}`;
  const res = await fetch(targetUrl, init);
  if (!res.ok) {
    throw new Error(`API request failed (${res.status}): ${url}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStates: (params?: { region?: string; type?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.region) sp.set('region', params.region);
    if (params?.type) sp.set('type', params.type);
    if (params?.q) sp.set('q', params.q);
    const qs = sp.toString();
    return fetchJson<{ data: StateUnit[]; total: number }>(`/api/v1/states${qs ? `?${qs}` : ''}`);
  },

  getStateDetail: (id: string) =>
    fetchJson<{
      data: {
        state: StateUnit;
        districts: DistrictUnit[];
        constituencies: Constituency[];
        assembliesCount: number;
        representatives: RepresentativeProfile[];
        localBodies: LocalBodyRecord[];
        sansadMps: SansadMemberSummary[];
        rajyaSabhaMps: RajyaSabhaMemberSummary[];
        delimitation: DelimitationStateRow | null;
        electoralStats: StateElectoralStatistics | null;
        sirRecord: SirStateRecord | null;
      };
    }>(`/api/v1/states/${encodeURIComponent(id)}`),

  getDistricts: (stateId?: string) =>
    fetchJson<{ data: DistrictUnit[]; total: number }>(
      `/api/v1/districts${stateId ? `?stateId=${encodeURIComponent(stateId)}` : ''}`
    ),

  getConstituencies: (stateId?: string) =>
    fetchJson<{ data: Constituency[]; total: number }>(
      `/api/v1/constituencies${stateId ? `?stateId=${encodeURIComponent(stateId)}` : ''}`
    ),

  lookupConstituency: (params: { name: string; stateId?: string; mpsno?: number }) => {
    const sp = new URLSearchParams({ name: params.name });
    if (params.stateId) sp.set('stateId', params.stateId);
    if (params.mpsno) sp.set('mpsno', String(params.mpsno));
    return fetchJson<{
      data: {
        name: string;
        state: StateUnit | null;
        curated: Constituency | null;
        sansadMp: SansadMemberSummary | null;
        electionResult: ConstituencyElectionResult | null;
        delimitation: DelimitationStateRow | null;
      };
    }>(`/api/v1/constituencies/lookup?${sp.toString()}`);
  },

  getConstituencyDetail: (id: string) =>
    fetchJson<{
      data: {
        constituency: Constituency;
        representative: RepresentativeProfile | null;
        sansadMp: SansadMemberSummary | null;
        electionResult: ConstituencyElectionResult | null;
        delimitation: DelimitationStateRow | null;
      };
    }>(`/api/v1/constituencies/${encodeURIComponent(id)}`),

  // Lok Sabha
  getSansadParties: () =>
    fetchJson<{ data: SansadPartySummary[]; total: number }>('/api/v1/sansad/parties'),

  getSansadMembers: (params?: { party?: string; state?: string; q?: string; page?: number; size?: number }) => {
    const sp = new URLSearchParams();
    if (params?.party) sp.set('party', params.party);
    if (params?.state) sp.set('state', params.state);
    if (params?.q) sp.set('q', params.q);
    if (params?.page) sp.set('page', String(params.page));
    if (params?.size) sp.set('size', String(params.size));
    const qs = sp.toString();
    return fetchJson<{
      data: SansadMemberSummary[];
      total: number;
      page: number;
      size: number;
      source: string;
    }>(`/api/v1/sansad/members${qs ? `?${qs}` : ''}`);
  },

  getSansadMemberDetail: (mpsno: number) =>
    fetchJson<{ data: SansadMemberDetail }>(`/api/v1/sansad/members/${mpsno}`),

  // Rajya Sabha
  getRajyaSabhaParties: () =>
    fetchJson<{ data: SansadPartySummary[]; total: number }>('/api/v1/rs/parties'),

  getRajyaSabhaMembers: (params?: { party?: string; state?: string; q?: string; page?: number; size?: number }) => {
    const sp = new URLSearchParams();
    if (params?.party) sp.set('party', params.party);
    if (params?.state) sp.set('state', params.state);
    if (params?.q) sp.set('q', params.q);
    if (params?.page) sp.set('page', String(params.page));
    if (params?.size) sp.set('size', String(params.size));
    const qs = sp.toString();
    return fetchJson<{
      data: RajyaSabhaMemberSummary[];
      total: number;
      page: number;
      size: number;
      source: string;
    }>(`/api/v1/rs/members${qs ? `?${qs}` : ''}`);
  },

  getRajyaSabhaMemberDetail: (mpsno: number) =>
    fetchJson<{ data: RajyaSabhaMemberDetail }>(`/api/v1/rs/members/${mpsno}`),

  // Assembly Constituencies & MLAs
  getMlaSources: () =>
    fetchJson<{ data: StateMlaSourceRegistry[]; total: number }>('/api/v1/mla-sources'),

  getAssemblies: (params?: {
    stateId?: string;
    q?: string;
    verifiedOnly?: boolean;
    category?: string;
    page?: number;
    size?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.stateId) sp.set('stateId', params.stateId);
    if (params?.q) sp.set('q', params.q);
    if (params?.verifiedOnly) sp.set('verifiedOnly', 'true');
    if (params?.category) sp.set('category', params.category);
    if (params?.page) sp.set('page', String(params.page));
    if (params?.size) sp.set('size', String(params.size));
    const qs = sp.toString();
    return fetchJson<{
      data: AssemblyConstituencyRecord[];
      total: number;
      verifiedCount: number;
      page: number;
      size: number;
    }>(`/api/v1/assemblies${qs ? `?${qs}` : ''}`);
  },

  getAssemblyDetail: (id: string) =>
    fetchJson<{
      data: {
        assembly: AssemblyConstituencyRecord;
        state: StateUnit | null;
        sourceRegistry: StateMlaSourceRegistry | null;
        sirRecord: SirAssemblyRecord | null;
        delimitation: DelimitationStateRow | null;
        lokSabhaMp?: SansadMemberSummary | null;
      };
    }>(`/api/v1/assemblies/${encodeURIComponent(id)}`),

  // Election Commission & SIR Tracker
  getElectionCommissionOverview: () =>
    fetchJson<{
      data: {
        referenceCycle: string;
        statesCount: number;
        totalRegisteredElectors: number;
        maleElectors: number;
        femaleElectors: number;
        thirdGenderElectors: number;
        totalVotesCast: number;
        nationalTurnoutPercent: number;
        totalPollingBooths: number;
        sirPhase1Count: number;
        sirPhase2Count: number;
        sirActiveCount: number;
        officialRegistrationPortal: string;
        stateStatistics: StateElectoralStatistics[];
      };
    }>('/api/v1/election-commission/overview'),

  getElectionCommissionStates: (params?: { region?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.region) sp.set('region', params.region);
    if (params?.q) sp.set('q', params.q);
    const qs = sp.toString();
    return fetchJson<{ data: StateElectoralStatistics[]; total: number }>(
      `/api/v1/election-commission/states${qs ? `?${qs}` : ''}`
    );
  },

  getElectionCommissionConstituencies: (level: 'LOK_SABHA' | 'ASSEMBLY', stateId = 'ALL') =>
    fetchJson<{
      data: Array<{
        id: string;
        code: string;
        name: string;
        stateId: string;
        stateName: string;
        districtName?: string;
        totalElectors: number | null;
        maleElectors?: number | null;
        femaleElectors?: number | null;
        pollingBooths?: number | null;
        turnoutPercent: number | null;
        category?: string;
        sourceName?: string;
      }>;
      total: number;
    }>(
      `/api/v1/election-commission/constituencies?level=${level}&stateId=${encodeURIComponent(stateId)}`
    ),

  getSirOverview: () =>
    fetchJson<{
      data: {
        formulaBanner: string;
        phase1States: number;
        phase2States: number;
        publishedStatesCount: number;
        aggregatePreSirPublished: number;
        aggregateFinalPublished: number;
        aggregateNetDeltaPublished: number;
        aggregateNetPercentPublished: number | null;
        states: SirStateRecord[];
        importLogs: DataImportRun[];
      };
    }>('/api/v1/sir/overview'),

  getSirDistricts: (stateId = 'ALL') =>
    fetchJson<{ data: SirDistrictRecord[]; total: number }>(
      `/api/v1/sir/districts?stateId=${encodeURIComponent(stateId)}`
    ),

  getSirAssemblies: (stateId = 'ALL') =>
    fetchJson<{ data: SirAssemblyRecord[]; total: number }>(
      `/api/v1/sir/assemblies?stateId=${encodeURIComponent(stateId)}`
    ),

  importSirBatch: (
    rows: Array<{
      stateId: string;
      preSirElectors?: number | null;
      draftElectors?: number | null;
      draftOmissions?: number | null;
      claimsForm6Additions?: number | null;
      finalElectors?: number | null;
      sourceName?: string;
      referenceDate?: string;
    }>
  ) =>
    fetchJson<{ data: { updated: number; rejected: number; log: DataImportRun } }>(
      '/api/v1/sir/import',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows }),
      }
    ),

  getRepresentatives: (params?: { chamber?: string; party?: string; status?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.chamber) sp.set('chamber', params.chamber);
    if (params?.party) sp.set('party', params.party);
    if (params?.status) sp.set('status', params.status);
    if (params?.q) sp.set('q', params.q);
    const qs = sp.toString();
    return fetchJson<{ data: RepresentativeProfile[]; total: number }>(
      `/api/v1/representatives${qs ? `?${qs}` : ''}`
    );
  },

  getParties: () => fetchJson<{ data: PoliticalParty[]; total: number }>('/api/v1/parties'),

  getElections: (type?: string) =>
    fetchJson<{ data: ElectionSummary[]; constituencyResults: ConstituencyElectionResult[] }>(
      `/api/v1/elections${type ? `?type=${encodeURIComponent(type)}` : ''}`
    ),

  getDemographics: (region?: string) =>
    fetchJson<{ nationalObservations: CensusObservation[]; stateMetrics: StateUnit[] }>(
      `/api/v1/demographics${region ? `?region=${encodeURIComponent(region)}` : ''}`
    ),

  getDelimitationScenarios: () =>
    fetchJson<{ data: DelimitationScenario[] }>('/api/v1/delimitation/scenarios'),

  getDelimitationComparison: (scenario: DelimitationScenario['id'], totalSeats?: number) => {
    const sp = new URLSearchParams({ scenario });
    if (totalSeats) sp.set('totalSeats', String(totalSeats));
    return fetchJson<{ data: { scenario: DelimitationScenario; rows: DelimitationStateRow[] } }>(
      `/api/v1/delimitation/comparison?${sp.toString()}`
    );
  },

  getDelimitationAssemblies: () =>
    fetchJson<{
      data: Array<{
        stateId: string;
        stateName: string;
        currentAssemblySeats: number | null;
        proposedAssemblySeats: number | null;
        increase: number;
        womenReservedAssembly33: number | null;
      }>;
      totals: {
        currentAssemblyTotal: number;
        proposedAssemblyTotal: number;
        womenReservedTotal: number;
      };
    }>('/api/v1/delimitation/assemblies'),

  getLocalBodies: (params?: { category?: string; stateId?: string }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.stateId) sp.set('stateId', params.stateId);
    const qs = sp.toString();
    return fetchJson<{
      ruralTiers: LocalGovernanceTier[];
      urbanTiers: LocalGovernanceTier[];
      records: LocalBodyRecord[];
    }>(`/api/v1/local-bodies${qs ? `?${qs}` : ''}`);
  },

  getGeoBoundaries: (layer: GeoLayerType, stateId?: string) => {
    const sp = new URLSearchParams({ layer });
    if (stateId) sp.set('stateId', stateId);
    return fetchJson<GeoFeatureCollection>(`/api/v1/geo/boundaries?${sp.toString()}`);
  },

  getObservatorySources: () =>
    fetchJson<{ data: DataSourceProvenance[] }>('/api/v1/observatory/sources'),

  getObservatoryImports: () =>
    fetchJson<{ data: DataImportRun[] }>('/api/v1/observatory/imports'),

  search: (q: string, category = 'ALL') =>
    fetchJson<{ data: SearchResultItem[]; total: number }>(
      `/api/v1/search?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`
    ),

  getOpenApiSpec: () => fetchJson<Record<string, unknown>>('/api/v1/openapi.json'),

  // Live Civic & Leader News Pulse + Official Social Channels
  getNews: (params?: {
    category?: NewsFeedCategory;
    q?: string;
    stateId?: string;
    leader?: string;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.q) sp.set('q', params.q);
    if (params?.stateId) sp.set('stateId', params.stateId);
    if (params?.leader) sp.set('leader', params.leader);
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return fetchJson<{
      data: {
        items: CivicNewsItem[];
        source: 'live-rss' | 'cached-rss' | 'unavailable';
        socials: OfficialSocialChannel[];
        queryApplied: string;
      };
    }>(`/api/v1/news${qs ? `?${qs}` : ''}`);
  },

  // Live Portal Sync Status & Manual Refresh
  getLiveSyncStatus: () =>
    fetchJson<{
      data: {
        checkedAt: string;
        portals: LivePortalStatus[];
        syncedStateCount: number;
        syncedMlaTotal: number;
        syncedStates: Record<string, { syncedAt: string; count: number }>;
      };
    }>('/api/v1/live-sync/status'),

  refreshLiveSync: () =>
    fetchJson<{
      data: {
        checkedAt: string;
        portals: LivePortalStatus[];
        syncedStateCount: number;
        syncedMlaTotal: number;
        syncedStates: Record<string, { syncedAt: string; count: number }>;
      };
    }>('/api/v1/live-sync/refresh', { method: 'POST' }),

  // Unified Relational Civic Bundle for a State/UT
  getStateRelations: (stateId: string) =>
    fetchJson<{
      data: {
        state: StateUnit;
        districts: DistrictUnit[];
        lokSabhaMps: SansadMemberSummary[];
        rajyaSabhaMps: RajyaSabhaMemberSummary[];
        assemblies: AssemblyConstituencyRecord[];
        verifiedMlaCount: number;
        electoralStats: StateElectoralStatistics | null;
        sirRecord: SirStateRecord | null;
        delimitation: DelimitationStateRow | null;
        localBodies: LocalBodyRecord[];
        sourceRegistry: StateMlaSourceRegistry | null;
        news: CivicNewsItem[];
      };
    }>(`/api/v1/relations/state/${encodeURIComponent(stateId)}`),

  // --- Live Democracy, Multi-Level Elections, Parliament & Intelligence ---
  getLiveDemocracyOverview: () =>
    fetchJson<{
      data: {
        lastUpdated: string;
        activeElections: ElectionEventRecord[];
        upcomingElections: ElectionEventRecord[];
        recentElections: ElectionEventRecord[];
        authorities: ElectionAuthority[];
        calendarHighlights: PoliticalCalendarEvent[];
        latestNews: CivicNewsItem[];
        trendingTopics: TrendingTopicRecord[];
        sessions: ParliamentarySessionRecord[];
        bills: ParliamentBillRecord[];
        reactions: PoliticalReactionItem[];
        timeline: PoliticalTimelineEvent[];
      };
    }>('/api/v1/live-democracy/overview'),

  getActiveElections: (category = 'ALL') =>
    fetchJson<{ data: ElectionEventRecord[]; total: number; checkedAt: string }>(
      `/api/v1/elections/active?category=${encodeURIComponent(category)}`
    ),

  getUpcomingElections: (category = 'ALL') =>
    fetchJson<{ data: ElectionEventRecord[]; total: number }>(
      `/api/v1/elections/upcoming?category=${encodeURIComponent(category)}`
    ),

  getRecentElectionResults: (category = 'ALL') =>
    fetchJson<{ data: ElectionEventRecord[]; total: number }>(
      `/api/v1/elections/recent-results?category=${encodeURIComponent(category)}`
    ),

  getElectionAuthorities: (category = 'ALL') =>
    fetchJson<{ data: ElectionAuthority[]; total: number }>(
      `/api/v1/elections/authorities?category=${encodeURIComponent(category)}`
    ),

  getElectionHistory: (params?: { level?: string; stateId?: string; party?: string }) => {
    const sp = new URLSearchParams();
    if (params?.level) sp.set('level', params.level);
    if (params?.stateId) sp.set('stateId', params.stateId);
    if (params?.party) sp.set('party', params.party);
    const qs = sp.toString();
    return fetchJson<{ data: HistoricalElectionArchiveRow[]; total: number }>(
      `/api/v1/elections/history${qs ? `?${qs}` : ''}`
    );
  },

  getElectionCalendar: (params?: { eventType?: string; stateId?: string }) => {
    const sp = new URLSearchParams();
    if (params?.eventType) sp.set('eventType', params.eventType);
    if (params?.stateId) sp.set('stateId', params.stateId);
    const qs = sp.toString();
    return fetchJson<{ data: PoliticalCalendarEvent[]; total: number }>(
      `/api/v1/elections/calendar${qs ? `?${qs}` : ''}`
    );
  },

  getElectionDetail: (id: string) =>
    fetchJson<{ data: { election: ElectionEventRecord; authority: ElectionAuthority | null } }>(
      `/api/v1/elections/${encodeURIComponent(id)}`
    ),

  getLatestNews: (params?: {
    category?: NewsFeedCategory;
    q?: string;
    stateId?: string;
    leader?: string;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.q) sp.set('q', params.q);
    if (params?.stateId) sp.set('stateId', params.stateId);
    if (params?.leader) sp.set('leader', params.leader);
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return fetchJson<{
      data: {
        items: CivicNewsItem[];
        source: 'live-rss' | 'cached-rss' | 'unavailable';
        socials: OfficialSocialChannel[];
        queryApplied: string;
      };
    }>(`/api/v1/news/latest${qs ? `?${qs}` : ''}`);
  },

  getTrendingTopics: (category = 'ALL') =>
    fetchJson<{ data: TrendingTopicRecord[]; total: number }>(
      `/api/v1/news/topics?category=${encodeURIComponent(category)}`
    ),

  getTopicDetail: (id: string) =>
    fetchJson<{ data: { topic: TrendingTopicRecord; relatedBills: ParliamentBillRecord[] } }>(
      `/api/v1/news/topics/${encodeURIComponent(id)}`
    ),

  getRepresentativeNews: (idOrName: string | number, stateId?: string) => {
    const sp = new URLSearchParams();
    if (stateId) sp.set('stateId', stateId);
    const qs = sp.toString();
    return fetchJson<{
      data: {
        items: CivicNewsItem[];
        source: 'live-rss' | 'cached-rss' | 'unavailable';
        socials: OfficialSocialChannel[];
        queryApplied: string;
      };
    }>(`/api/v1/news/representative/${encodeURIComponent(String(idOrName))}${qs ? `?${qs}` : ''}`);
  },

  getConstituencyNews: (idOrName: string, stateId?: string) => {
    const sp = new URLSearchParams();
    if (stateId) sp.set('stateId', stateId);
    const qs = sp.toString();
    return fetchJson<{
      data: {
        items: CivicNewsItem[];
        source: 'live-rss' | 'cached-rss' | 'unavailable';
        socials: OfficialSocialChannel[];
        queryApplied: string;
      };
    }>(`/api/v1/news/constituency/${encodeURIComponent(idOrName)}${qs ? `?${qs}` : ''}`);
  },

  getParliamentSessions: () =>
    fetchJson<{ data: ParliamentarySessionRecord[]; total: number }>('/api/v1/parliament/sessions'),

  getParliamentBills: (params?: { status?: string; house?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set('status', params.status);
    if (params?.house) sp.set('house', params.house);
    if (params?.q) sp.set('q', params.q);
    const qs = sp.toString();
    return fetchJson<{
      data: { items: ParliamentBillRecord[]; source: string; lastSynced: string };
    }>(`/api/v1/parliament/bills${qs ? `?${qs}` : ''}`);
  },

  getParliamentTimeline: () =>
    fetchJson<{ data: PoliticalTimelineEvent[]; total: number }>('/api/v1/parliament/timeline'),

  getPoliticalReactions: (params?: { topicId?: string; stanceGroup?: string; partyCode?: string }) => {
    const sp = new URLSearchParams();
    if (params?.topicId) sp.set('topicId', params.topicId);
    if (params?.stanceGroup) sp.set('stanceGroup', params.stanceGroup);
    if (params?.partyCode) sp.set('partyCode', params.partyCode);
    const qs = sp.toString();
    return fetchJson<{ data: PoliticalReactionItem[]; total: number }>(
      `/api/v1/reactions${qs ? `?${qs}` : ''}`
    );
  },

  getPoliticalTimeline: (params?: { category?: string; stateId?: string }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.stateId) sp.set('stateId', params.stateId);
    const qs = sp.toString();
    return fetchJson<{ data: PoliticalTimelineEvent[]; total: number }>(
      `/api/v1/political-timeline${qs ? `?${qs}` : ''}`
    );
  },

  getIngestionLogs: () =>
    fetchJson<{ data: SourceIngestionLogRecord[] }>('/api/v1/observatory/ingestion'),
};
