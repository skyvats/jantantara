import type {
  ParliamentBillRecord,
  ParliamentarySessionRecord,
  PoliticalTimelineEvent,
  SourceIngestionLogRecord,
} from '../../src/types/domain.js';

const PRS_BILLTRACK_URL = 'https://prsindia.org/billtrack';
const BILL_CACHE_TTL_MS = 15 * 60 * 1000;

let cachedBills: ParliamentBillRecord[] | null = null;
let billsLastFetchedAt = 0;
let lastPrsStatus: SourceIngestionLogRecord['status'] = 'Active';
let lastPrsNote = 'PRS BillTrack active bills synchronized.';

export const PARLIAMENT_SESSIONS: ParliamentarySessionRecord[] = [
  {
    id: 'session-winter-2026',
    name: 'Winter Session 2026 (18th Lok Sabha / 269th Rajya Sabha)',
    year: 2026,
    status: 'Scheduled / Upcoming',
    commencementDate: '2026-12-21',
    conclusionDate: '2026-12-30',
    plannedSittings: 7,
    houses: 'Lok Sabha & Rajya Sabha',
    keyAgenda: [
      'Consideration of pending legislative business from 2026 BillTrack list',
      'Supplementary Demands for Grants & Parliamentary Committee reports',
      'Follow-up legislative items on Delimitation, Co-operative Societies & Minerals regulation',
    ],
    officialBulletinUrl: 'https://sansad.in/ls/bulletin',
    sourceName: 'Ministry of Parliamentary Affairs & Digital Sansad Bulletin',
    lastVerified: '2026-12-06',
  },
  {
    id: 'session-monsoon-2026',
    name: 'Monsoon Session 2026 (18th Lok Sabha)',
    year: 2026,
    status: 'Concluded',
    commencementDate: '2026-07-21',
    conclusionDate: '2026-08-19',
    plannedSittings: 19,
    houses: 'Lok Sabha & Rajya Sabha',
    keyAgenda: [
      'Passage of Delimitation (Second) Bill 2026 & Constitutional (132nd Amendment) Bill',
      'Union Territories Laws (Amendment) Second Bill 2026',
      'Tribunals Reforms Bill & National Co-operative Development Corporation Amendment',
    ],
    officialBulletinUrl: 'https://sansad.in/ls',
    sourceName: 'Lok Sabha & Rajya Sabha Secretariats',
    lastVerified: '2026-12-06',
  },
  {
    id: 'session-budget-2026',
    name: 'Budget Session 2026 (18th Lok Sabha)',
    year: 2026,
    status: 'Concluded',
    commencementDate: '2026-01-31',
    conclusionDate: '2026-04-04',
    plannedSittings: 27,
    houses: 'Lok Sabha & Rajya Sabha',
    keyAgenda: [
      'Union Budget 2026–27 & Finance Bill passage',
      'Department-related Standing Committee scrutiny of Ministry Grants',
      'Motion of Thanks to President Address',
    ],
    officialBulletinUrl: 'https://sansad.in/ls',
    sourceName: 'Digital Sansad Parliamentary Record',
    lastVerified: '2026-12-06',
  },
  {
    id: 'session-budget-2027',
    name: 'Budget Session 2027 (Indicative Constitutional Schedule)',
    year: 2027,
    status: 'Scheduled / Upcoming',
    commencementDate: '2027-01-29',
    conclusionDate: '2027-04-02',
    plannedSittings: null,
    houses: 'Lok Sabha & Rajya Sabha',
    keyAgenda: [
      'President Joint Address & Economic Survey 2026–27',
      'Presentation of Union Budget 2027–28 (Tentative)',
    ],
    officialBulletinUrl: 'https://sansad.in/',
    sourceName: 'Parliamentary Convention (Tentative Horizon)',
    lastVerified: '2026-12-06',
  },
];

const CURATED_BILLS_BASELINE: ParliamentBillRecord[] = [
  {
    id: 'bill-delimitation-second-2026',
    billNumber: 'Bill No. 2026-DL2',
    title: 'The Delimitation (Second) Bill, 2026',
    ministry: 'Law and Justice',
    introductionDate: '2026-08-12',
    houseIntroduced: 'Lok Sabha',
    status: 'Passed by Both Houses',
    lokSabhaStatus: 'Passed (Aug 2026)',
    rajyaSabhaStatus: 'Passed (Aug 2026)',
    presidentialAssent: 'Constitutional & Statutory Rules Pending Notification',
    actNumber: null,
    keyProvisions: [
      'Establishes framework for Lok Sabha and State Assembly constituency readjustment',
      'Interlocks 33% Women Reservation (Nari Shakti Vandan Adhiniyam) trigger criteria',
      'Reference basis under 50% proportional expansion analytical scenario (543 -> 824 seats)',
    ],
    officialPdfOrPageUrl: 'https://prsindia.org/billtrack/the-delimitation-second-bill-2026',
    prsAnalysisUrl: 'https://prsindia.org/billtrack/the-delimitation-second-bill-2026',
    sourceName: 'PRS Legislative Research / Digital Sansad',
    relatedTopicId: 'topic-winter-session-2026',
    lastUpdated: '2026-12-06',
  },
  {
    id: 'bill-const-132-amendment-2026',
    billNumber: '132nd Constitutional Amendment',
    title: 'The Constitution (One Hundred and Thirty-Second Amendment) Bill, 2026',
    ministry: 'Law and Justice',
    introductionDate: '2026-08-10',
    houseIntroduced: 'Lok Sabha',
    status: 'Referred to Committee',
    lokSabhaStatus: 'Introduced · Joint Committee Review',
    rajyaSabhaStatus: 'Pending House Consideration',
    presidentialAssent: null,
    actNumber: null,
    keyProvisions: [
      'Constitutional provisions connected with representation and legislative structure',
      'Requires special majority under Article 368 plus state ratification where federal clauses apply',
    ],
    officialPdfOrPageUrl: 'https://prsindia.org/billtrack/the-constitution-132nd-amendment-bill-2026',
    prsAnalysisUrl: 'https://prsindia.org/billtrack/the-constitution-132nd-amendment-bill-2026',
    sourceName: 'PRS Legislative Research / Lok Sabha Bulletin',
    relatedTopicId: 'topic-winter-session-2026',
    lastUpdated: '2026-12-06',
  },
  {
    id: 'bill-ut-laws-second-2026',
    billNumber: 'Bill No. 2026-UT2',
    title: 'The Union Territories Laws (Amendment) Second Bill, 2026',
    ministry: 'Home Affairs',
    introductionDate: '2026-08-11',
    houseIntroduced: 'Lok Sabha',
    status: 'Passed by Lok Sabha',
    lokSabhaStatus: 'Passed',
    rajyaSabhaStatus: 'Listed for Consideration',
    presidentialAssent: null,
    actNumber: null,
    keyProvisions: [
      'Updates governance, municipal, and statutory provisions across Union Territories',
      'Harmonizes UT legislative procedures ahead of Delimitation & local elections',
    ],
    officialPdfOrPageUrl: 'https://prsindia.org/billtrack/the-union-territories-laws-amendment-second-bill-2026',
    prsAnalysisUrl: 'https://prsindia.org/billtrack/the-union-territories-laws-amendment-second-bill-2026',
    sourceName: 'PRS Legislative Research',
    relatedTopicId: 'topic-winter-session-2026',
    lastUpdated: '2026-12-06',
  },
  {
    id: 'bill-ncdc-amendment-2026',
    billNumber: 'Bill No. 2026-COOP',
    title: 'The National Co-operative Development Corporation (Amendment) Bill, 2026',
    ministry: 'Cooperation',
    introductionDate: '2026-07-28',
    houseIntroduced: 'Lok Sabha',
    status: 'Pending',
    lokSabhaStatus: 'Introduced · Listed for Winter Session',
    rajyaSabhaStatus: 'Not Introduced',
    presidentialAssent: null,
    actNumber: null,
    keyProvisions: [
      'Expands NCDC financing authority for rural co-operative societies and agro-processing units',
      'Modernizes governance & audit transparency across primary co-operatives',
    ],
    officialPdfOrPageUrl: 'https://prsindia.org/billtrack/the-national-co-operative-development-corporation-amendment-bill-2026',
    prsAnalysisUrl: 'https://prsindia.org/billtrack/the-national-co-operative-development-corporation-amendment-bill-2026',
    sourceName: 'PRS Legislative Research',
    relatedTopicId: 'topic-parliament-bills-2026',
    lastUpdated: '2026-12-06',
  },
  {
    id: 'bill-mmdr-amendment-2026',
    billNumber: 'Bill No. 2026-MMDR',
    title: 'The Mines and Minerals (Development and Regulation) Amendment Bill, 2026',
    ministry: 'Mines',
    introductionDate: '2026-08-04',
    houseIntroduced: 'Lok Sabha',
    status: 'Introduced',
    lokSabhaStatus: 'Introduced · Consideration Pending',
    rajyaSabhaStatus: 'Not Introduced',
    presidentialAssent: null,
    actNumber: null,
    keyProvisions: [
      'Amends auction, critical mineral royalty & District Mineral Foundation (DMF) provisions',
      'Impacts mineral-bearing states including Jharkhand, Odisha, Chhattisgarh & Rajasthan',
    ],
    officialPdfOrPageUrl: 'https://prsindia.org/billtrack/the-mines-and-minerals-development-and-regulation-amendment-bill-2026',
    prsAnalysisUrl: 'https://prsindia.org/billtrack/the-mines-and-minerals-development-and-regulation-amendment-bill-2026',
    sourceName: 'PRS Legislative Research',
    relatedTopicId: 'topic-parliament-bills-2026',
    lastUpdated: '2026-12-06',
  },
  {
    id: 'bill-tribunals-reforms-2026',
    billNumber: 'Bill No. 2026-TRIB',
    title: 'The Tribunals Reforms Bill, 2026',
    ministry: 'Finance / Law and Justice',
    introductionDate: '2026-07-24',
    houseIntroduced: 'Lok Sabha',
    status: 'Referred to Committee',
    lokSabhaStatus: 'Referred to Standing Committee',
    rajyaSabhaStatus: 'Pending',
    presidentialAssent: null,
    actNumber: null,
    keyProvisions: [
      'Revises tenure, search-cum-selection committees, and service conditions for tribunal members',
      'Addresses Supreme Court constitutional directives on judicial independence',
    ],
    officialPdfOrPageUrl: 'https://prsindia.org/billtrack/the-tribunals-reforms-bill-2026',
    prsAnalysisUrl: 'https://prsindia.org/billtrack/the-tribunals-reforms-bill-2026',
    sourceName: 'PRS Legislative Research',
    relatedTopicId: 'topic-judiciary-constitutional-2026',
    lastUpdated: '2026-12-06',
  },
  {
    id: 'bill-kerala-alteration-name-2026',
    billNumber: 'Bill No. 2026-KER',
    title: 'The Kerala (Alteration of Name) Bill, 2026',
    ministry: 'Home Affairs',
    introductionDate: '2026-08-14',
    houseIntroduced: 'Rajya Sabha',
    status: 'Pending',
    lokSabhaStatus: 'Not Introduced',
    rajyaSabhaStatus: 'Introduced under Article 3 Procedure',
    presidentialAssent: null,
    actNumber: null,
    keyProvisions: [
      'Follows Kerala Legislative Assembly resolution requesting Constitutional schedule update to Keralam',
      'Invokes Article 3 Parliamentary procedure for alteration of State name',
    ],
    officialPdfOrPageUrl: 'https://prsindia.org/billtrack/the-kerala-alteration-of-name-bill-2026',
    prsAnalysisUrl: 'https://prsindia.org/billtrack/the-kerala-alteration-of-name-bill-2026',
    sourceName: 'PRS Legislative Research',
    relatedTopicId: 'topic-state-assembly-cycle-2026',
    lastUpdated: '2026-12-06',
  },
];

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function inferMinistry(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes('delimitation') || lower.includes('constitution') || lower.includes('tribunal')) return 'Law and Justice';
  if (lower.includes('union territories') || lower.includes('kerala') || lower.includes('citizenship')) return 'Home Affairs';
  if (lower.includes('co-operative') || lower.includes('cooperative')) return 'Cooperation';
  if (lower.includes('mines') || lower.includes('mineral')) return 'Mines';
  if (lower.includes('finance') || lower.includes('banking') || lower.includes('tax') || lower.includes('insurance')) return 'Finance';
  if (lower.includes('shiksha') || lower.includes('education') || lower.includes('university')) return 'Education';
  if (lower.includes('health') || lower.includes('medical')) return 'Health and Family Welfare';
  return 'Union Ministry (Per PRS BillTrack)';
}

async function refreshBillsFromPrs(): Promise<ParliamentBillRecord[]> {
  const now = Date.now();
  if (cachedBills && now - billsLastFetchedAt < BILL_CACHE_TTL_MS) {
    return cachedBills;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(PRS_BILLTRACK_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'JanatantraCivicExplorer/2.0 (Parliamentary Research)',
        Accept: 'text/html',
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`PRS HTTP ${res.status}`);
    }

    const html = await res.text();
    const linkRe = /<a[^>]+href=["'](\/billtrack\/[a-z0-9-]+)["'][^>]*>([^<]{8,180})<\/a>/gi;
    const discovered = new Map<string, { title: string; url: string }>();

    let match: RegExpExecArray | null;
    while ((match = linkRe.exec(html)) !== null) {
      const slug = match[1];
      const title = decodeHtml(match[2]);
      if (
        !title ||
        title.toLowerCase() === 'billtrack' ||
        title.toLowerCase().includes('read more') ||
        slug === '/billtrack/'
      ) {
        continue;
      }
      if (/bill,\s*20\d{2}|amendment|rules,\s*20\d{2}/i.test(title)) {
        const fullUrl = `https://prsindia.org${slug}`;
        if (!discovered.has(fullUrl)) {
          discovered.set(fullUrl, { title, url: fullUrl });
        }
      }
    }

    const baselineByUrl = new Map(CURATED_BILLS_BASELINE.map((b) => [b.officialPdfOrPageUrl, b]));
    const merged: ParliamentBillRecord[] = [...CURATED_BILLS_BASELINE];

    for (const [url, info] of discovered.entries()) {
      if (baselineByUrl.has(url)) continue;
      if (merged.length >= 24) break;
      const slugId = `bill-prs-${url.split('/').pop() ?? merged.length}`;
      merged.push({
        id: slugId,
        billNumber: null,
        title: info.title,
        ministry: inferMinistry(info.title),
        introductionDate: '2026 Session Track',
        houseIntroduced: 'Lok Sabha',
        status: 'Pending',
        lokSabhaStatus: 'Tracked on PRS BillTrack',
        rajyaSabhaStatus: 'Tracked on PRS BillTrack',
        presidentialAssent: null,
        actNumber: null,
        keyProvisions: [
          `Official legislative entry indexed live from PRS Legislative Research (${info.title}).`,
          'Consult official PRS Bill summary & Lok Sabha/Rajya Sabha bulletins for clause-by-clause status.',
        ],
        officialPdfOrPageUrl: url,
        prsAnalysisUrl: url,
        sourceName: 'PRS Legislative Research (Live BillTrack)',
        relatedTopicId: 'topic-parliament-bills-2026',
        lastUpdated: new Date().toISOString().slice(0, 10),
      });
    }

    cachedBills = merged;
    billsLastFetchedAt = now;
    lastPrsStatus = 'Active';
    lastPrsNote = `Synced ${discovered.size} live bill entries from prsindia.org/billtrack.`;
    return merged;
  } catch (err) {
    lastPrsStatus = 'Delayed';
    lastPrsNote = `Using verified PRS snapshot baseline (${err instanceof Error ? err.message : 'network timeout'}).`;
    if (!cachedBills) {
      cachedBills = CURATED_BILLS_BASELINE;
    }
    return cachedBills;
  }
}

export function getParliamentSessions(): ParliamentarySessionRecord[] {
  return PARLIAMENT_SESSIONS;
}

export async function getParliamentBills(filters?: {
  status?: string;
  house?: string;
  q?: string;
}): Promise<{
  items: ParliamentBillRecord[];
  source: 'prs-live' | 'prs-baseline';
  lastSynced: string;
}> {
  const all = await refreshBillsFromPrs();
  let items = all;

  if (filters?.status && filters.status !== 'ALL') {
    items = items.filter((b) => b.status === filters.status);
  }
  if (filters?.house && filters.house !== 'ALL') {
    items = items.filter((b) => b.houseIntroduced === filters.house);
  }
  if (filters?.q && filters.q.trim()) {
    const term = filters.q.trim().toLowerCase();
    items = items.filter(
      (b) =>
        b.title.toLowerCase().includes(term) ||
        b.ministry.toLowerCase().includes(term) ||
        b.status.toLowerCase().includes(term)
    );
  }

  return {
    items,
    source: lastPrsStatus === 'Active' ? 'prs-live' : 'prs-baseline',
    lastSynced: new Date(billsLastFetchedAt || Date.now()).toISOString(),
  };
}

export async function getParliamentTimeline(): Promise<PoliticalTimelineEvent[]> {
  const { items: bills } = await getParliamentBills();
  const events: PoliticalTimelineEvent[] = [
    {
      id: 'ptl-winter-2026',
      date: '2026-12-21',
      category: 'Parliament',
      title: 'Winter Session 2026 Scheduled (Dec 21 – Dec 30, 7 Sitting Days)',
      summary:
        'Ministry of Parliamentary Affairs notified the 10-day Winter Session schedule across Lok Sabha and Rajya Sabha.',
      stateId: null,
      stateName: 'New Delhi · Parliament of India',
      authorityOrSource: 'Lok Sabha & Rajya Sabha Bulletin',
      sourceUrl: 'https://sansad.in/',
      verificationBadge: 'Parliamentary Record',
      linkedTopicId: 'topic-winter-session-2026',
    },
    ...bills.slice(0, 6).map((b, idx) => ({
      id: `ptl-bill-${idx}-${b.id}`,
      date: /^\d{4}-\d{2}-\d{2}$/.test(b.introductionDate) ? b.introductionDate : '2026-08-15',
      category: 'Parliament' as const,
      title: `${b.title} — ${b.status}`,
      summary: `${b.ministry} · ${b.lokSabhaStatus}`,
      stateId: null,
      stateName: b.houseIntroduced,
      authorityOrSource: b.sourceName,
      sourceUrl: b.officialPdfOrPageUrl,
      verificationBadge: 'Parliamentary Record' as const,
      linkedTopicId: b.relatedTopicId,
    })),
  ];

  return events.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPoliticalTimeline(filters?: {
  category?: string;
  stateId?: string;
}): Promise<PoliticalTimelineEvent[]> {
  const parlEvents = await getParliamentTimeline();
  const baseEvents: PoliticalTimelineEvent[] = [
    {
      id: 'pol-tl-tr-ulb-2026',
      date: '2026-12-06',
      category: 'Election',
      title: 'Tripura Municipal & Urban Local Bodies Counting Day (334 Wards)',
      summary:
        'SEC Tripura conducting round-by-round counting across Agartala Municipal Corporation and urban councils (268 declared, 66 in progress).',
      stateId: 'in-tr',
      stateName: 'Tripura',
      authorityOrSource: 'State Election Commission, Tripura',
      sourceUrl: 'https://sec.tripura.gov.in/',
      verificationBadge: 'Official Document',
      linkedElectionId: 'sec-tr-ulb-2026',
      linkedTopicId: 'topic-tripura-ulb-2026',
    },
    {
      id: 'pol-tl-sir-phase2-2026',
      date: '2026-12-05',
      category: 'Constitutional',
      title: 'ECI Special Intensive Revision (SIR Phase II) Disposal Window Across 12 States/UTs',
      summary:
        'Booth Level Officers and Electoral Registration Officers adjudicating Form 6 additions and draft omissions ahead of 2026 roll finalization.',
      stateId: null,
      stateName: '12 States & UTs (WB, TN, KL, JH, UP, TG & others)',
      authorityOrSource: 'Election Commission of India',
      sourceUrl: 'https://voters.eci.gov.in/',
      verificationBadge: 'Official Document',
      linkedTopicId: 'topic-eci-sir-2026',
    },
    {
      id: 'pol-tl-supreme-court-2026',
      date: '2026-11-28',
      category: 'Judiciary',
      title: 'Constitutional Bench Scrutiny on Electoral Roll Integrity & Federal Legislative Timelines',
      summary:
        'Supreme Court proceedings monitoring statutory transparency in electoral roll revisions and local body reservation compliance.',
      stateId: null,
      stateName: 'Supreme Court of India',
      authorityOrSource: 'Supreme Court Record / Live News',
      sourceUrl: 'https://www.sci.gov.in/',
      verificationBadge: 'Judicial Record',
      linkedTopicId: 'topic-judiciary-constitutional-2026',
    },
    {
      id: 'pol-tl-bye-nov-2026',
      date: '2026-11-23',
      category: 'Election',
      title: '2025–2026 Parliamentary & Assembly By-Election Results Certified (11 Seats)',
      summary:
        'Election Commission certified results across casual vacancies in WB, Jharkhand (Ghatsila), UP, Punjab & Nagaland.',
      stateId: 'in-jh',
      stateName: 'Multi-State',
      authorityOrSource: 'Election Commission of India',
      sourceUrl: 'https://results.eci.gov.in/',
      verificationBadge: 'Official Document',
      linkedElectionId: 'vs-bye-2025-26',
    },
    {
      id: 'pol-tl-lahdc-2025',
      date: '2025-10-20',
      category: 'State',
      title: 'LAHDC Leh Autonomous Hill Council 26-Seat Results Declared',
      summary:
        'District Election Officer Leh certified final tallies for all 26 Council constituencies in Union Territory of Ladakh.',
      stateId: 'in-la',
      stateName: 'Ladakh (UT)',
      authorityOrSource: 'Ladakh Election Authority / DEO Leh',
      sourceUrl: 'https://leh.nic.in/',
      verificationBadge: 'Official Document',
      linkedElectionId: 'lahdc-leh-2025',
    },
    {
      id: 'pol-tl-bihar-2025',
      date: '2025-11-23',
      category: 'Election',
      title: 'Bihar Vidhan Sabha 2025 Final Certified Result (243 Seats)',
      summary:
        'First full State Assembly general election conducted post-SIR Phase I roll update, recording 61.4% turnout.',
      stateId: 'in-br',
      stateName: 'Bihar',
      authorityOrSource: 'Election Commission of India',
      sourceUrl: 'https://results.eci.gov.in/',
      verificationBadge: 'Official Document',
      linkedElectionId: 'vs-br-2025',
    },
    {
      id: 'pol-tl-ls-2024',
      date: '2024-06-05',
      category: 'National',
      title: '18th Lok Sabha General Election Final Results Certified (543 Seats)',
      summary:
        'BJP 240, INC 99, SP 37, AITC 29, DMK 22, TDP 16, JD(U) 12 across 64.64 Cr votes cast.',
      stateId: null,
      stateName: 'All India',
      authorityOrSource: 'Election Commission of India',
      sourceUrl: 'https://results.eci.gov.in/',
      verificationBadge: 'Official Document',
      linkedElectionId: 'ls-2024',
    },
  ];

  let merged = [...baseEvents, ...parlEvents];
  if (filters?.category && filters.category !== 'ALL') {
    merged = merged.filter((e) => e.category === filters.category);
  }
  if (filters?.stateId && filters.stateId !== 'ALL') {
    merged = merged.filter((e) => e.stateId === filters.stateId || e.stateId === null);
  }

  const seen = new Set<string>();
  return merged
    .filter((e) => {
      if (seen.has(e.id)) return false;
      seen.add(e.id);
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getParliamentIngestionLog(): SourceIngestionLogRecord {
  return {
    id: 'ing-prs-billtrack',
    sourceName: 'PRS Legislative Research (BillTrack)',
    sourceUrl: PRS_BILLTRACK_URL,
    category: 'Parliament & Legislation',
    lastFetchedAt: new Date(billsLastFetchedAt || Date.now()).toISOString(),
    status: lastPrsStatus,
    recordsIndexed: cachedBills?.length ?? CURATED_BILLS_BASELINE.length,
    note: lastPrsNote,
  };
}
