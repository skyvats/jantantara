import { AIModuleError } from '../../../middleware/errorHandler.js';
import { executeValidatedMapQuery } from '../tools/geoTools.js';
import type { AIMapAction, AIResponse } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';
import { orchestrateAIRequest } from './aiOrchestrator.js';

export interface MapQueryInput {
  question: string;
  layer?: 'states' | 'lok_sabha' | 'districts' | 'assembly';
  stateId?: string;
  partyCode?: string;
  marginBelow?: number;
  category?: 'GEN' | 'SC' | 'ST';
}

export async function runMapAssistantQuery(input: MapQueryInput): Promise<AIResponse> {
  const q = input.question.toLowerCase();

  let operation: AIMapAction['operation'] = 'OPEN_LAYER';
  let layer: AIMapAction['layer'] = input.layer ?? 'states';
  let marginBelow = input.marginBelow;
  let category = input.category;
  const stateId = input.stateId ? normalizeStateIdentifier(input.stateId) ?? undefined : undefined;

  if (q.includes('close') || q.includes('margin')) {
    operation = 'FILTER_CONSTITUENCIES';
    layer = 'lok_sabha';
    marginBelow = marginBelow ?? 20000;
  } else if (q.includes('sc') || q.includes('st') || q.includes('reserved')) {
    operation = 'FILTER_CONSTITUENCIES';
    layer = layer === 'states' ? 'lok_sabha' : layer;
    category = q.includes('st') ? 'ST' : 'SC';
  } else if (q.includes('assembly')) {
    operation = 'OPEN_LAYER';
    layer = 'assembly';
  } else if (q.includes('district')) {
    operation = 'OPEN_LAYER';
    layer = 'districts';
  } else if (q.includes('constituen') || input.partyCode) {
    operation = 'FILTER_CONSTITUENCIES';
    layer = 'lok_sabha';
  } else if (stateId) {
    operation = 'HIGHLIGHT_STATE';
  }

  if (marginBelow !== undefined && (marginBelow < 0 || !Number.isFinite(marginBelow))) {
    throw new AIModuleError(400, 'INVALID_MAP_FILTER', 'marginBelow must be a non-negative integer.');
  }

  const queryResult = await executeValidatedMapQuery({
    operation,
    layer,
    stateId,
    partyCode: input.partyCode,
    marginBelow,
    category,
    title: input.question.slice(0, 90),
  });

  return orchestrateAIRequest({
    question: input.question,
    pageContext: {
      activeModule: 'political-map',
      activeGeoLayer: queryResult.mapAction.layer,
      stateId,
    },
    taskGuidance: `VALIDATED MAP QUERY EXECUTED ON BACKEND:\n${JSON.stringify(queryResult, null, 2)}`,
    mapAction: queryResult.mapAction,
    fallbackVisualization:
      queryResult.sample.length > 0
        ? {
            type: 'table',
            data: {
              title: queryResult.mapAction.title,
              columns: Object.keys(queryResult.sample[0]),
              rows: queryResult.sample.map((row) =>
                Object.values(row).map((v) => (v === null || v === undefined ? 'Not Available' : String(v)))
              ),
            },
          }
        : { type: 'none', data: null },
    enableTools: true,
    cacheable: true,
  });
}
