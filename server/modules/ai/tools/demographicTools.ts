import {
  CENSUS_OBSERVATIONS,
  DELIMITATION_SCENARIOS,
  LOCAL_BODIES,
  RURAL_GOVERNANCE_TIERS,
  STATES_AND_UTS,
  URBAN_GOVERNANCE_TIERS,
  computeDelimitationComparison,
} from '../../../data/indiaData.js';
import type { DelimitationScenario } from '../../../../src/types/domain.js';
import type { AICitation, AIToolDefinition } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';

function nowIso() {
  return new Date().toISOString();
}

export const demographicTools: AIToolDefinition[] = [
  {
    name: 'getStateProfileAndComparison',
    description:
      'Retrieve Census 2011 demographics, parliamentary/assembly seat counts, and compare up to 4 Indian States or Union Territories.',
    parameters: {
      type: 'OBJECT',
      properties: {
        stateIds: {
          type: 'ARRAY',
          itemsType: 'STRING',
          description: 'List of State/UT IDs or names (e.g., ["in-up", "in-tn"]). Omit to return top states summary.',
        },
      },
    },
    execute: async (args) => {
      const requested = Array.isArray(args.stateIds) ? args.stateIds.map(String) : [];
      const resolvedIds = requested
        .map((id) => normalizeStateIdentifier(id))
        .filter((x): x is string => Boolean(x));

      const matched =
        resolvedIds.length > 0
          ? STATES_AND_UTS.filter((s) => resolvedIds.includes(s.id))
          : [...STATES_AND_UTS].sort((a, b) => b.lokSabhaSeats - a.lokSabhaSeats).slice(0, 12);

      const totalLs = STATES_AND_UTS.reduce((s, x) => s + x.lokSabhaSeats, 0);
      const totalRs = STATES_AND_UTS.reduce((s, x) => s + x.rajyaSabhaSeats, 0);
      const totalPop = STATES_AND_UTS.reduce((s, x) => s + x.population2011, 0);

      const citations: AICitation[] = [
        {
          title: 'Census of India 2011 & Local Government Directory (LGD)',
          url: 'https://censusindia.gov.in/',
          publisher: 'Office of the Registrar General & Census Commissioner, India',
          sourceType: 'official',
          publishedAt: '2011',
          retrievedAt: nowIso(),
        },
      ];

      return {
        toolName: 'getStateProfileAndComparison',
        summary: `Retrieved verified metrics for ${matched.length} States/UTs (All-India baseline: ${totalLs} LS seats, ${totalRs} RS seats).`,
        data: {
          nationalTotals: {
            statesCount: STATES_AND_UTS.filter((s) => s.type === 'STATE').length,
            utsCount: STATES_AND_UTS.filter((s) => s.type === 'UNION_TERRITORY').length,
            totalLokSabhaSeats: totalLs,
            totalRajyaSabhaSeats: totalRs,
            totalPopulation2011: totalPop,
          },
          states: matched,
          nationalCensusObservations: CENSUS_OBSERVATIONS.slice(0, 8),
        },
        citations,
      };
    },
  },
  {
    name: 'getDelimitationAnalysis',
    description:
      'Retrieve deterministic Delimitation scenarios including Existing 1971 freeze (543), 2026 Delimitation Bill (824 LS + 50% Assembly + 33% Women reservation), and 2027 proportional projection.',
    parameters: {
      type: 'OBJECT',
      properties: {
        scenarioId: {
          type: 'STRING',
          description: 'Scenario ID.',
          enum: ['existing-1971', 'illustrative-2026-bill', 'census-2011-proportional'],
        },
        stateId: { type: 'STRING', description: 'Optional State/UT ID to focus on one state impact row.' },
      },
    },
    execute: async (args) => {
      const scenarioId = (
        typeof args.scenarioId === 'string' ? args.scenarioId : 'illustrative-2026-bill'
      ) as DelimitationScenario['id'];
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      const result = computeDelimitationComparison(scenarioId);
      const rows = stateId
        ? result.rows.filter((r) => r.stateId === stateId)
        : [...result.rows].sort((a, b) => b.absoluteIncrease - a.absoluteIncrease).slice(0, 12);

      const citations: AICitation[] = [
        {
          title: result.scenario.name,
          url: result.scenario.sourceUrl ?? 'https://prsindia.org/billtrack/the-delimitation-second-bill-2026',
          publisher: 'PRS Legislative Research / Constitutional Delimitation Dataset',
          sourceType: result.scenario.id === 'census-2011-proportional' ? 'estimate' : 'official',
          publishedAt: result.scenario.sourceDate,
          retrievedAt: nowIso(),
        },
      ];

      return {
        toolName: 'getDelimitationAnalysis',
        summary: `Calculated ${result.scenario.shortLabel} (${result.scenario.totalSeats} Lok Sabha seats) across ${rows.length} states.`,
        data: {
          allScenarios: DELIMITATION_SCENARIOS,
          activeScenario: result.scenario,
          stateImpactRows: rows,
        },
        citations,
        epistemicNote:
          'Constituency boundaries under the 2026 Delimitation Bill await Delimitation Commission notification; seat projections are statutory/analytical simulations based on published Census baselines.',
      };
    },
  },
  {
    name: 'getLocalGovernanceStructure',
    description:
      'Retrieve India 3-tier Rural Panchayati Raj and Urban Municipal Local Body structures and verified LGD sample records.',
    parameters: {
      type: 'OBJECT',
      properties: {
        stateId: { type: 'STRING', description: 'Optional State/UT ID filter.' },
      },
    },
    execute: async (args) => {
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      const records = stateId ? LOCAL_BODIES.filter((l) => l.stateId === stateId) : LOCAL_BODIES.slice(0, 12);

      return {
        toolName: 'getLocalGovernanceStructure',
        summary: `Loaded 3-tier PRI & ULB architecture with ${records.length} LGD local body records.`,
        data: {
          ruralTiers: RURAL_GOVERNANCE_TIERS,
          urbanTiers: URBAN_GOVERNANCE_TIERS,
          localBodyRecords: records,
        },
        citations: [
          {
            title: 'Local Government Directory (LGD) & 73rd/74th Constitutional Amendments',
            url: 'https://lgdirectory.gov.in/',
            publisher: 'Ministry of Panchayati Raj / MoHUA',
            sourceType: 'official',
            publishedAt: '2026',
            retrievedAt: nowIso(),
          },
        ],
      };
    },
  },
];
