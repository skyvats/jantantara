import {
  CONSTITUENCIES,
  CONSTITUENCY_RESULTS,
  DISTRICTS,
  PIN_CODE_INDEX,
  STATES_AND_UTS,
} from '../../../data/indiaData.js';
import { getRealLokSabhaGeo, resolveStateId } from '../../../data/indiaGeo.js';
import { getSansadMembers } from '../../../services/sansadService.js';
import type { AICitation, AIMapAction, AIToolDefinition } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';

function nowIso() {
  return new Date().toISOString();
}

export interface ValidatedMapQueryInput {
  operation: AIMapAction['operation'];
  layer?: 'states' | 'lok_sabha' | 'districts' | 'assembly';
  stateId?: string;
  partyCode?: string;
  marginBelow?: number;
  turnoutAbove?: number;
  category?: 'GEN' | 'SC' | 'ST';
  metric?: 'lokSabhaSeats' | 'literacyRate2011' | 'population2011';
  title?: string;
}

export async function executeValidatedMapQuery(input: ValidatedMapQueryInput) {
  const layer = input.layer ?? 'states';
  const stateId = input.stateId ? normalizeStateIdentifier(input.stateId) ?? undefined : undefined;
  const { members } = await getSansadMembers();

  if (layer === 'lok_sabha' || input.operation === 'FILTER_CONSTITUENCIES') {
    const lsFeatures = getRealLokSabhaGeo(STATES_AND_UTS, members).features;
    let matched = lsFeatures;

    if (stateId) {
      matched = matched.filter((f) => f.properties.stateId === stateId);
    }
    if (input.partyCode) {
      const p = input.partyCode.trim().toUpperCase();
      matched = matched.filter((f) => (f.properties.winningParty || '').toUpperCase() === p);
    }
    if (input.category) {
      matched = matched.filter((f) => f.properties.category === input.category);
    }
    if (typeof input.marginBelow === 'number') {
      const closeIds = new Set(
        CONSTITUENCY_RESULTS.filter((r) => typeof r.margin === 'number' && r.margin <= input.marginBelow!).map(
          (r) => r.constituencyName.toLowerCase()
        )
      );
      matched = matched.filter((f) => closeIds.has((f.properties.pcName || f.properties.name).toLowerCase()));
    }
    if (typeof input.turnoutAbove === 'number') {
      const turnoutIds = new Set(
        CONSTITUENCIES.filter((c) => typeof c.turnout2024 === 'number' && c.turnout2024 >= input.turnoutAbove!).map(
          (c) => c.name.toLowerCase()
        )
      );
      matched = matched.filter((f) => turnoutIds.has((f.properties.pcName || f.properties.name).toLowerCase()));
    }

    const sample = matched.slice(0, 20).map((f) => ({
      id: f.properties.id,
      name: f.properties.name,
      stateName: f.properties.stateName,
      mpName: f.properties.mpName ?? 'Not Available',
      party: f.properties.winningParty ?? 'IND',
      category: f.properties.category ?? 'GEN',
    }));

    const mapAction: AIMapAction = {
      operation: input.operation,
      layer: 'lok_sabha',
      title: input.title || 'Filtered Lok Sabha Constituencies',
      filters: {
        stateId,
        partyCode: input.partyCode,
        marginBelow: input.marginBelow,
        turnoutAbove: input.turnoutAbove,
        category: input.category,
        matchedIds: matched.slice(0, 120).map((f) => f.properties.id),
        matchedCount: matched.length,
      },
    };

    return { mapAction, matchedCount: matched.length, sample };
  }

  // States or districts layer
  let matchedStates = STATES_AND_UTS;
  if (stateId) {
    matchedStates = matchedStates.filter((s) => s.id === stateId);
  }
  const mapAction: AIMapAction = {
    operation: input.operation,
    layer,
    title: input.title || (stateId ? `${matchedStates[0]?.name ?? stateId} Map View` : 'India Civic Map Filter'),
    filters: {
      stateId,
      metric: input.metric ?? 'lokSabhaSeats',
      matchedIds: matchedStates.map((s) => s.id),
      matchedCount: matchedStates.length,
    },
  };

  return {
    mapAction,
    matchedCount: matchedStates.length,
    sample: matchedStates.slice(0, 12).map((s) => ({
      id: s.id,
      name: s.name,
      lokSabhaSeats: s.lokSabhaSeats,
      assemblySeats: s.assemblySeats,
      literacyRate2011: s.literacyRate2011,
      population2011: s.population2011,
    })),
  };
}

export const geoTools: AIToolDefinition[] = [
  {
    name: 'queryPoliticalMapData',
    description:
      'Filter and inspect India geographic layers (States/UTs, 543 Lok Sabha Constituencies, Districts, Assembly scope) and generate a validated map highlight action.',
    parameters: {
      type: 'OBJECT',
      properties: {
        operation: {
          type: 'STRING',
          description: 'Validated map operation.',
          enum: ['FILTER_CONSTITUENCIES', 'HIGHLIGHT_STATE', 'OPEN_LAYER', 'COMPARE_STATES'],
        },
        layer: {
          type: 'STRING',
          description: 'Target GeoJSON layer.',
          enum: ['states', 'lok_sabha', 'districts', 'assembly'],
        },
        stateId: { type: 'STRING', description: 'Optional State/UT ID.' },
        partyCode: { type: 'STRING', description: 'Optional winning party code filter for Lok Sabha PCs (e.g., BJP, INC, AITC, DMK).' },
        marginBelow: { type: 'INTEGER', description: 'Filter constituencies with margin <= this number.' },
        category: { type: 'STRING', description: 'Optional reservation category.', enum: ['GEN', 'SC', 'ST'] },
        pinCode: { type: 'STRING', description: 'Optional 6-digit Indian PIN code lookup (e.g., 827001, 110001).' },
      },
      required: ['operation'],
    },
    execute: async (args) => {
      if (typeof args.pinCode === 'string' && args.pinCode.trim()) {
        const pin = args.pinCode.trim();
        const pinEntry = PIN_CODE_INDEX.find((p) => p.pin === pin);
        if (pinEntry) {
          const pc = CONSTITUENCIES.find((c) => c.id === pinEntry.constituencyId);
          return {
            toolName: 'queryPoliticalMapData',
            summary: `PIN ${pin} (${pinEntry.area}, ${pinEntry.stateName}) maps to ${pc?.name ?? pinEntry.constituencyId}.`,
            data: { pinMatch: pinEntry, constituency: pc ?? null },
            citations: [
              {
                title: `JANATANTRA PIN-to-Constituency Spatial Crosswalk (${pin})`,
                url: 'https://www.eci.gov.in/',
                publisher: 'JANATANTRA Spatial Registry / ECI Boundaries',
                sourceType: 'official',
                publishedAt: '2024',
                retrievedAt: nowIso(),
              },
            ],
          };
        }
      }

      const result = await executeValidatedMapQuery({
        operation: (args.operation as AIMapAction['operation']) || 'OPEN_LAYER',
        layer: (args.layer as AIMapAction['layer']) || 'states',
        stateId: typeof args.stateId === 'string' ? args.stateId : undefined,
        partyCode: typeof args.partyCode === 'string' ? args.partyCode : undefined,
        marginBelow: typeof args.marginBelow === 'number' ? args.marginBelow : undefined,
        category: (args.category as 'GEN' | 'SC' | 'ST') || undefined,
      });

      const stateName = args.stateId
        ? STATES_AND_UTS.find((s) => s.id === normalizeStateIdentifier(String(args.stateId)))?.name
        : undefined;

      const citations: AICitation[] = [
        {
          title: `JANATANTRA GeoJSON Spatial Index (${result.mapAction.layer})`,
          url: 'https://www.openstreetmap.org/copyright',
          publisher: 'DataMeet / ECI Delimitation Order 2008 / OpenStreetMap',
          sourceType: 'official',
          publishedAt: '2024',
          retrievedAt: nowIso(),
        },
      ];

      return {
        toolName: 'queryPoliticalMapData',
        summary: `Matched ${result.matchedCount} geographic features on ${result.mapAction.layer}${stateName ? ` in ${stateName}` : ''}.`,
        data: {
          ...result,
          districtsSample: args.stateId
            ? DISTRICTS.filter((d) => d.stateId === resolveStateId(String(args.stateId))).slice(0, 8)
            : [],
        },
        citations,
      };
    },
  },
];
