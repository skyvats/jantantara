import {
  CONSTITUENCIES,
  CONSTITUENCY_RESULTS,
  ELECTIONS,
  POLITICAL_PARTIES,
  STATES_AND_UTS,
} from '../../../data/indiaData.js';
import {
  ELECTION_EVENTS,
  HISTORICAL_ELECTION_ARCHIVE,
  POLITICAL_CALENDAR_EVENTS,
} from '../../../data/electionIntelligenceData.js';
import { STATE_ELECTORAL_STATISTICS } from '../../../data/electionCommissionData.js';
import type { AICitation, AIToolDefinition } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';

function nowIso() {
  return new Date().toISOString();
}

export function deterministicElectionOverview(electionId?: string, year?: number) {
  const matchedEvent = electionId
    ? ELECTION_EVENTS.find((e) => e.id === electionId)
    : year
    ? ELECTION_EVENTS.find((e) => e.year === year)
    : ELECTION_EVENTS.find((e) => e.id === 'ls-2024') ?? ELECTION_EVENTS[0];

  const legacySummary =
    (electionId ? ELECTIONS.find((e) => e.id === electionId) : null) ??
    (year ? ELECTIONS.find((e) => e.year === year && e.type === 'LOK_SABHA') : null);

  return {
    matchedEvent: matchedEvent
      ? {
          id: matchedEvent.id,
          name: matchedEvent.name,
          year: matchedEvent.year,
          category: matchedEvent.category,
          level: matchedEvent.level,
          status: matchedEvent.status,
          verificationStatus: matchedEvent.verificationStatus,
          authorityName: matchedEvent.authorityName,
          authorityUrl: matchedEvent.authorityUrl,
          totalSeats: matchedEvent.totalSeats,
          seatsDeclared: matchedEvent.seatsDeclared,
          seatsLeadingCount: matchedEvent.seatsLeadingCount,
          majorityMark: matchedEvent.majorityMark,
          turnoutPercent: matchedEvent.turnoutPercent,
          previousTurnoutPercent: matchedEvent.previousTurnoutPercent,
          partyTallies: matchedEvent.partyTallies.slice(0, 12),
          closeContestsSample: [...matchedEvent.constituencyResults]
            .filter((r) => typeof r.winningMargin === 'number' && r.winningMargin > 0)
            .sort((a, b) => (a.winningMargin ?? 9e9) - (b.winningMargin ?? 9e9))
            .slice(0, 6),
          historicalCoverageNote: matchedEvent.historicalCoverageNote ?? null,
        }
      : null,
    legacySummary: legacySummary ?? null,
    activeAndUpcomingCount: {
      active: ELECTION_EVENTS.filter((e) =>
        ['Polling in progress', 'Counting scheduled', 'Counting in progress', 'Trends available', 'Results partially declared'].includes(e.status)
      ).map((e) => ({ id: e.id, name: e.name, status: e.status, stateName: e.stateName })),
      upcoming: ELECTION_EVENTS.filter((e) => e.status === 'Upcoming' || e.status === 'Polling scheduled').map((e) => ({
        id: e.id,
        name: e.name,
        pollingDate: e.pollingDate,
        stateName: e.stateName,
      })),
    },
  };
}

export function deterministicCompareElectionCycles(yearA = 2019, yearB = 2024, stateId?: string) {
  const cycleA = ELECTIONS.find((e) => e.year === yearA && (!stateId || e.stateId === stateId || e.stateId === null));
  const cycleB = ELECTIONS.find((e) => e.year === yearB && (!stateId || e.stateId === stateId || e.stateId === null));
  const histA = HISTORICAL_ELECTION_ARCHIVE.find((h) => h.year === yearA && (!stateId || h.stateId === stateId));
  const histB = HISTORICAL_ELECTION_ARCHIVE.find((h) => h.year === yearB && (!stateId || h.stateId === stateId));

  const recA = cycleA ?? histA ?? null;
  const recB = cycleB ?? histB ?? null;

  const partyDelta: Array<{
    partyCode: string;
    partyName: string;
    seatsYearA: number;
    seatsYearB: number;
    seatChange: number;
    voteShareYearA: number | null;
    voteShareYearB: number | null;
  }> = [];

  if (recA && recB) {
    const mapA = new Map(recA.partyBreakdown.map((p) => [p.partyCode, p]));
    const mapB = new Map(recB.partyBreakdown.map((p) => [p.partyCode, p]));
    const codes = new Set([...mapA.keys(), ...mapB.keys()]);
    for (const code of codes) {
      const a = mapA.get(code);
      const b = mapB.get(code);
      partyDelta.push({
        partyCode: code,
        partyName: b?.partyName ?? a?.partyName ?? code,
        seatsYearA: a?.seats ?? 0,
        seatsYearB: b?.seats ?? 0,
        seatChange: (b?.seats ?? 0) - (a?.seats ?? 0),
        voteShareYearA: a?.voteSharePercent ?? null,
        voteShareYearB: b?.voteSharePercent ?? null,
      });
    }
    partyDelta.sort((x, y) => Math.max(y.seatsYearB, y.seatsYearA) - Math.max(x.seatsYearB, x.seatsYearA));
  }

  return {
    yearA,
    yearB,
    stateScope: stateId ? STATES_AND_UTS.find((s) => s.id === stateId)?.name ?? stateId : 'National / India',
    cycleA: recA ? { year: recA.year, totalSeats: recA.totalSeats, turnoutPercent: recA.turnoutPercent, winningPartyCode: recA.winningPartyCode, sourceName: recA.sourceName } : null,
    cycleB: recB ? { year: recB.year, totalSeats: recB.totalSeats, turnoutPercent: recB.turnoutPercent, winningPartyCode: recB.winningPartyCode, sourceName: recB.sourceName } : null,
    partyComparison: partyDelta.slice(0, 12),
    coverageLimitation: stateId
      ? 'State-level multi-cycle party-by-party breakdowns are limited to states present in the verified election archive; national Lok Sabha 2019 vs 2024 figures are complete.'
      : null,
  };
}

export function deterministicCloseContests(marginBelow = 15000, stateId?: string, limit = 15) {
  const rows: Array<{
    source: string;
    electionName: string;
    constituencyName: string;
    stateName: string;
    winner: string;
    partyCode: string;
    margin: number;
    resultState: string;
  }> = [];

  for (const ev of ELECTION_EVENTS) {
    for (const c of ev.constituencyResults) {
      if (typeof c.winningMargin === 'number' && c.winningMargin > 0 && c.winningMargin <= marginBelow) {
        if (stateId && c.linkedStateId && c.linkedStateId !== stateId) continue;
        if (stateId && !c.linkedStateId && ev.stateId && ev.stateId !== stateId) continue;
        rows.push({
          source: ev.authorityShort,
          electionName: ev.shortTitle,
          constituencyName: c.constituencyName,
          stateName: ev.stateName,
          winner: c.winningOrLeadingCandidate,
          partyCode: c.partyCode,
          margin: c.winningMargin,
          resultState: c.resultState,
        });
      }
    }
  }

  for (const r of CONSTITUENCY_RESULTS) {
    if (typeof r.margin === 'number' && r.margin > 0 && r.margin <= marginBelow) {
      const st = STATES_AND_UTS.find((s) => s.name === r.stateName);
      if (stateId && st?.id !== stateId) continue;
      const winner = r.candidates.find((c) => c.status === 'WON') ?? r.candidates[0];
      rows.push({
        source: 'ECI 2024 Curated Sample',
        electionName: `Lok Sabha ${r.electionYear}`,
        constituencyName: r.constituencyName,
        stateName: r.stateName,
        winner: winner?.candidateName ?? 'Not Available',
        partyCode: winner?.partyCode ?? 'IND',
        margin: r.margin,
        resultState: 'Officially Declared',
      });
    }
  }

  const deduped = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const key = `${row.electionName}:${row.constituencyName}`.toLowerCase();
    if (!deduped.has(key)) deduped.set(key, row);
  }

  return Array.from(deduped.values())
    .sort((a, b) => a.margin - b.margin)
    .slice(0, limit);
}

export const electionTools: AIToolDefinition[] = [
  {
    name: 'getElectionOverview',
    description:
      'Retrieve deterministic multi-level Indian election results, active/upcoming elections, party tallies, turnout, and authority metadata.',
    parameters: {
      type: 'OBJECT',
      properties: {
        electionId: { type: 'STRING', description: 'Optional election ID such as ls-2024, vs-br-2025, vs-dl-2025.' },
        year: { type: 'INTEGER', description: 'Optional election year (e.g., 2024, 2025, 2026).' },
      },
    },
    execute: async (args) => {
      const electionId = typeof args.electionId === 'string' ? args.electionId : undefined;
      const year = typeof args.year === 'number' ? args.year : undefined;
      const data = deterministicElectionOverview(electionId, year);
      const citations: AICitation[] = [
        {
          title: data.matchedEvent?.name ?? 'Election Commission of India Results Portal',
          url: data.matchedEvent?.authorityUrl ?? 'https://results.eci.gov.in/',
          publisher: data.matchedEvent?.authorityName ?? 'Election Commission of India (ECI)',
          sourceType: 'official',
          publishedAt: data.matchedEvent ? String(data.matchedEvent.year) : null,
          retrievedAt: nowIso(),
        },
      ];
      return {
        toolName: 'getElectionOverview',
        summary: data.matchedEvent
          ? `Loaded ${data.matchedEvent.name} (${data.matchedEvent.status}, ${data.matchedEvent.totalSeats} seats).`
          : 'Loaded multi-level election summary and active/upcoming schedule.',
        data,
        citations,
      };
    },
  },
  {
    name: 'compareElectionCycles',
    description:
      'Compare two election cycles (such as 2019 vs 2024 Lok Sabha) with deterministic party seat deltas, vote shares, and turnout differences.',
    parameters: {
      type: 'OBJECT',
      properties: {
        yearA: { type: 'INTEGER', description: 'First election year (default 2019).' },
        yearB: { type: 'INTEGER', description: 'Second election year (default 2024).' },
        stateId: { type: 'STRING', description: 'Optional State/UT ID (e.g., in-up) if comparing a state.' },
      },
    },
    execute: async (args) => {
      const yearA = typeof args.yearA === 'number' ? args.yearA : 2019;
      const yearB = typeof args.yearB === 'number' ? args.yearB : 2024;
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      const data = deterministicCompareElectionCycles(yearA, yearB, stateId);
      const citations: AICitation[] = [
        {
          title: `ECI Statistical Archive (${yearA} vs ${yearB})`,
          url: 'https://www.eci.gov.in/statistical-reports',
          publisher: 'Election Commission of India',
          sourceType: 'historical',
          publishedAt: `${yearB}`,
          retrievedAt: nowIso(),
        },
      ];
      return {
        toolName: 'compareElectionCycles',
        summary: `Compared ${yearA} and ${yearB} across ${data.partyComparison.length} major parties (${data.stateScope}).`,
        data,
        citations,
        epistemicNote: data.coverageLimitation ?? undefined,
      };
    },
  },
  {
    name: 'getCloseContests',
    description:
      'Find constituencies with narrowest winning margins below a threshold across indexed Lok Sabha and Assembly election datasets.',
    parameters: {
      type: 'OBJECT',
      properties: {
        marginBelow: { type: 'INTEGER', description: 'Maximum winning margin in votes (default 20000).' },
        stateId: { type: 'STRING', description: 'Optional State/UT ID filter.' },
        limit: { type: 'INTEGER', description: 'Max number of contests to return (1-30).' },
      },
    },
    execute: async (args) => {
      const marginBelow = typeof args.marginBelow === 'number' ? args.marginBelow : 20000;
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      const limit = typeof args.limit === 'number' ? Math.min(30, args.limit) : 12;
      const contests = deterministicCloseContests(marginBelow, stateId, limit);
      const citations: AICitation[] = [
        {
          title: 'ECI Constituency Results & Returning Officer Margins',
          url: 'https://results.eci.gov.in/',
          publisher: 'Election Commission of India',
          sourceType: 'official',
          publishedAt: '2025',
          retrievedAt: nowIso(),
        },
      ];
      return {
        toolName: 'getCloseContests',
        summary: `Found ${contests.length} indexed contests with winning margin <= ${marginBelow.toLocaleString('en-IN')} votes.`,
        data: {
          contests,
          coverageNote:
            'Margin query searches JANATANTRA indexed constituency result tables (2024 Lok Sabha sample + Bihar 2025 + Delhi 2025 + recent cycles), not an unindexed full 543-seat candidate table.',
        },
        citations,
      };
    },
  },
  {
    name: 'getConstituencyResults',
    description:
      'Retrieve candidate-level result or ECI turnout details for a named Lok Sabha constituency or party overview.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Constituency name or party code.' },
      },
      required: ['query'],
    },
    execute: async (args) => {
      const q = String(args.query || '').trim().toLowerCase();
      const constituency = CONSTITUENCIES.find((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase() === q);
      const result = constituency
        ? CONSTITUENCY_RESULTS.find((r) => r.constituencyId === constituency.id)
        : CONSTITUENCY_RESULTS.find((r) => r.constituencyName.toLowerCase().includes(q));
      const party = POLITICAL_PARTIES.find((p) => p.code.toLowerCase() === q || p.name.toLowerCase().includes(q));
      const calendar = POLITICAL_CALENDAR_EVENTS.slice(0, 6);

      const citations: AICitation[] = [
        {
          title: 'ECI General Election Results & Turnout Data',
          url: 'https://results.eci.gov.in/',
          publisher: 'Election Commission of India',
          sourceType: 'official',
          publishedAt: '2024',
          retrievedAt: nowIso(),
        },
      ];
      return {
        toolName: 'getConstituencyResults',
        summary: result
          ? `Found candidate-level result for ${result.constituencyName}.`
          : party
          ? `Found party record for ${party.name} (${party.code}).`
          : `Searched curated constituency results for "${args.query}".`,
        data: {
          constituency: constituency ?? null,
          result: result ?? null,
          party: party ?? null,
          turnoutSummarySample: STATE_ELECTORAL_STATISTICS.slice(0, 6).map((s) => ({
            stateName: s.stateName,
            turnoutPercent: s.turnoutPercent,
          })),
          upcomingCalendar: calendar,
        },
        citations,
      };
    },
  },
];
