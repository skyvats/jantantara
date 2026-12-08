import type { AICitation, AIToolResult } from '../types/ai.types.js';
import { rankSources } from './sourceRanker.js';

export function buildCitationsFromEvidence(
  contextCitations: AICitation[],
  retrievedCitations: AICitation[],
  toolResults: AIToolResult[]
): AICitation[] {
  const toolCitations = toolResults.flatMap((r) => r.citations);
  return rankSources([...contextCitations, ...retrievedCitations, ...toolCitations]);
}
