import { ELECTION_ANALYST_PROMPT } from '../prompts/electionPrompt.js';
import {
  deterministicCloseContests,
  deterministicCompareElectionCycles,
  deterministicElectionOverview,
} from '../tools/electionTools.js';
import type { AICitation, AIResponse, AIVisualization } from '../types/ai.types.js';
import { orchestrateAIRequest } from './aiOrchestrator.js';

export interface ElectionAnalysisInput {
  electionId?: string;
  compareYearA?: number;
  compareYearB?: number;
  stateId?: string;
  question?: string;
}

export async function analyzeElectionWithAI(input: ElectionAnalysisInput): Promise<AIResponse> {
  const overview = deterministicElectionOverview(input.electionId);
  const comparison =
    input.compareYearA && input.compareYearB
      ? deterministicCompareElectionCycles(input.compareYearA, input.compareYearB, input.stateId)
      : null;
  const closeContests = deterministicCloseContests(15000, input.stateId, 8);

  const fallbackVisualization: AIVisualization = overview.matchedEvent?.partyTallies.length
    ? {
        type: 'bar',
        data: {
          title: `${overview.matchedEvent.name} — Verified Seat Share`,
          categories: overview.matchedEvent.partyTallies.slice(0, 8).map((p) => p.partyCode),
          series: [
            {
              name: 'Seats Won',
              data: overview.matchedEvent.partyTallies.slice(0, 8).map((p) => p.seatsWon),
            },
          ],
        },
      }
    : { type: 'none', data: null };

  const extraCitations: AICitation[] = overview.matchedEvent
    ? [
        {
          title: overview.matchedEvent.name,
          url: overview.matchedEvent.authorityUrl,
          publisher: overview.matchedEvent.authorityName,
          sourceType: 'official',
          publishedAt: String(overview.matchedEvent.year),
          retrievedAt: new Date().toISOString(),
        },
      ]
    : [];

  const question =
    input.question?.trim() ||
    (comparison
      ? `Analyse the ${comparison.yearA} vs ${comparison.yearB} election comparison and key party swings.`
      : `Analyse ${overview.matchedEvent?.name ?? 'Indian election results'}, seat distribution, turnout, and close contests.`);

  return orchestrateAIRequest({
    question,
    pageContext: {
      activeModule: 'elections',
      electionId: input.electionId,
      stateId: input.stateId,
    },
    systemPromptExtra: ELECTION_ANALYST_PROMPT,
    taskGuidance: `DETERMINISTIC BACKEND CALCULATIONS (DO NOT MODIFY NUMBERS):\n${JSON.stringify(
      { overview, comparison, closeContests },
      null,
      2
    )}`,
    extraCitations,
    fallbackVisualization,
    enableTools: true,
    cacheable: true,
  });
}
