import { STATES_AND_UTS, computeDelimitationComparison } from '../../../data/indiaData.js';
import { RESEARCH_ANALYST_PROMPT } from '../prompts/researchPrompt.js';
import type { AIResponse, AIVisualization } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';
import { orchestrateAIRequest } from './aiOrchestrator.js';

export interface ResearchQueryInput {
  topic: string;
  stateIds?: string[];
  includeDelimitation?: boolean;
}

export async function runAIResearchWorkflow(input: ResearchQueryInput): Promise<AIResponse> {
  const resolvedStates = (input.stateIds ?? [])
    .map((id) => normalizeStateIdentifier(id))
    .filter((x): x is string => Boolean(x));

  const matchedStates = resolvedStates.length
    ? STATES_AND_UTS.filter((s) => resolvedStates.includes(s.id))
    : STATES_AND_UTS.slice(0, 6);

  const delim = input.includeDelimitation
    ? computeDelimitationComparison('illustrative-2026-bill').rows.filter((r) =>
        matchedStates.some((s) => s.id === r.stateId)
      )
    : [];

  const fallbackVisualization: AIVisualization = {
    type: 'bar',
    data: {
      title: 'State Representation & Literacy Baseline',
      categories: matchedStates.map((s) => s.isoCode.replace('IN-', '')),
      series: [
        { name: 'Lok Sabha Seats', data: matchedStates.map((s) => s.lokSabhaSeats) },
        { name: 'Rajya Sabha Seats', data: matchedStates.map((s) => s.rajyaSabhaSeats) },
      ],
    },
  };

  return orchestrateAIRequest({
    question: input.topic,
    pageContext: {
      activeModule: 'ai-assistant',
      mode: 'research',
      stateId: matchedStates[0]?.id ?? null,
    },
    systemPromptExtra: RESEARCH_ANALYST_PROMPT,
    taskGuidance: `VERIFIED RESEARCH DATASET SLICE:\n${JSON.stringify(
      { states: matchedStates, delimitationRows: delim },
      null,
      2
    )}`,
    fallbackVisualization,
    enableTools: true,
    cacheable: true,
  });
}
