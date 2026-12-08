import type { AICitation } from '../types/ai.types.js';

const PRIORITY_WEIGHT: Record<AICitation['sourceType'], number> = {
  official: 5,
  historical: 4,
  news: 3,
  estimate: 2,
  analysis: 1,
};

export function rankSources(citations: AICitation[]): AICitation[] {
  const deduped = new Map<string, AICitation>();

  for (const c of citations) {
    if (!c || !c.title) continue;
    const key = `${(c.url || '').toLowerCase()}|${c.title.toLowerCase()}`;
    const existing = deduped.get(key);
    if (!existing || PRIORITY_WEIGHT[c.sourceType] > PRIORITY_WEIGHT[existing.sourceType]) {
      deduped.set(key, c);
    }
  }

  return Array.from(deduped.values())
    .sort((a, b) => PRIORITY_WEIGHT[b.sourceType] - PRIORITY_WEIGHT[a.sourceType])
    .slice(0, 12);
}
