import { STATES_AND_UTS, DATA_SOURCES, POLITICAL_PARTIES } from '../../../data/indiaData.js';
import { executeControlledTool } from '../tools/toolRegistry.js';
import type { AICitation, AIToolResult } from '../types/ai.types.js';
import { rankSources } from './sourceRanker.js';
import type { ResolvedPageContext } from '../context/pageContext.js';

export interface RetrievedRecordItem {
  sourceName: string;
  sourceType: AICitation['sourceType'];
  data: unknown;
}

export interface RetrievedKnowledgeBundle {
  records: RetrievedRecordItem[];
  citations: AICitation[];
}

export async function retrieveGroundedContextForQuery(
  question: string,
  pageContext: ResolvedPageContext
): Promise<RetrievedKnowledgeBundle> {
  const q = question.toLowerCase();
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];

  const ctxState = pageContext.verifiedContextData.state as { id?: string } | undefined;
  const inferredState =
    ctxState?.id ||
    STATES_AND_UTS.find((s) => q.includes(s.name.toLowerCase()))?.id;

  if (q.includes('election') || q.includes('2019') || q.includes('2024') || q.includes('seat') || q.includes('margin') || q.includes('close') || q.includes('turnout') || q.includes('party')) {
    if (q.includes('2019') && q.includes('2024')) {
      calls.push({ name: 'compareElectionCycles', args: { yearA: 2019, yearB: 2024, ...(inferredState ? { stateId: inferredState } : {}) } });
    }
    if (q.includes('close') || q.includes('margin') || q.includes('narrow')) {
      calls.push({ name: 'getCloseContests', args: { marginBelow: 20000, ...(inferredState ? { stateId: inferredState } : {}), limit: 10 } });
    } else {
      calls.push({ name: 'getElectionOverview', args: {} });
    }
  }

  if (q.includes('parliament') || q.includes('bill') || q.includes('lok sabha') || q.includes('rajya sabha') || q.includes('session')) {
    calls.push({ name: 'getParliamentActivity', args: {} });
  }

  if (q.includes('sir') || q.includes('electoral roll') || q.includes('voter') || q.includes('election commission') || q.includes('eci')) {
    calls.push({ name: 'getElectoralRollAndSirStats', args: inferredState ? { stateId: inferredState } : {} });
  }

  if (q.includes('delimitation') || q.includes('824') || q.includes('2026')) {
    calls.push({ name: 'getDelimitationAnalysis', args: inferredState ? { stateId: inferredState } : {} });
  }

  if (q.includes('chief minister') || q.includes('prime minister') || q.includes('president') || q.includes('mla') || q.includes('mp') || q.includes('who is')) {
    calls.push({
      name: 'searchRepresentatives',
      args: {
        query: q.includes('chief minister') ? 'Chief Minister' : question.slice(0, 80),
        ...(inferredState ? { stateId: inferredState } : {}),
      },
    });
  }

  if (q.includes('news') || q.includes('latest') || q.includes('recent') || q.includes('headline') || q.includes('trending')) {
    calls.push({ name: 'getLatestCivicNews', args: { ...(inferredState ? { stateId: inferredState } : {}), limit: 6 } });
  }

  if (inferredState || q.includes('literacy') || q.includes('census') || q.includes('population') || q.includes('compare') || q.includes('political structure')) {
    calls.push({ name: 'getStateProfileAndComparison', args: inferredState ? { stateIds: [inferredState] } : {} });
  }

  // Deduplicate tool invocations and cap at 3 pre-retrievals for fast prompt latency
  const uniqueCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const seen = new Set<string>();
  for (const c of calls) {
    if (!seen.has(c.name)) {
      seen.add(c.name);
      uniqueCalls.push(c);
    }
    if (uniqueCalls.length >= 3) break;
  }

  const results: AIToolResult[] = [];
  for (const c of uniqueCalls) {
    try {
      results.push(await executeControlledTool(c.name, c.args));
    } catch {
      // Ignore optional pre-retrieval rejection; model can still request tools explicitly
    }
  }

  const records: RetrievedRecordItem[] = results.map((r) => ({
    sourceName: r.toolName,
    sourceType: r.citations[0]?.sourceType ?? 'official',
    data: r.data,
  }));

  if (q.includes('political structure') || q.includes('lok sabha and rajya sabha')) {
    records.push({
      sourceName: 'Constitution & Parliamentary Architecture Baseline',
      sourceType: 'official',
      data: {
        legislature: 'Bicameral Union Parliament: Lok Sabha (House of the People, 543 elected seats) and Rajya Sabha (Council of States, max 250 / 245 current strength: 233 elected by State/UT MLAs + 12 nominated by President).',
        partiesSample: POLITICAL_PARTIES.slice(0, 6).map((p) => `${p.name} (${p.code})`),
        provenanceSourcesCount: DATA_SOURCES.length,
      },
    });
  }

  const citations = rankSources([
    ...pageContext.contextCitations,
    ...results.flatMap((r) => r.citations),
  ]);

  return { records, citations };
}
