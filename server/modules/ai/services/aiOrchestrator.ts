import crypto from 'crypto';
import { incrementDailyUsage } from '../../../middleware/rateLimiter.js';
import { aiResponseCache } from '../../../shared/cache/aiCache.js';
import { loadAIConfig } from '../../../shared/config/aiConfig.js';
import { aiLogger } from '../../../shared/logger/aiLogger.js';
import { buildGroundedUserPrompt } from '../context/contextBuilder.js';
import { resolveVerifiedPageContext } from '../context/pageContext.js';
import { JANATANTRA_SYSTEM_PROMPT } from '../prompts/systemPrompt.js';
import { createAIProvider } from '../providers/providerFactory.js';
import { buildCitationsFromEvidence } from '../retrieval/citationBuilder.js';
import { retrieveGroundedContextForQuery } from '../retrieval/documentRetriever.js';
import { executeControlledTool, getControlledToolList } from '../tools/toolRegistry.js';
import type {
  AIChatHistoryTurn,
  AIMapAction,
  AIPageContext,
  AIResponse,
  AIVisualization,
} from '../types/ai.types.js';
import { validateAndNormalizeAIResponse } from '../validators/responseValidator.js';

export interface OrchestrateOptions {
  question: string;
  history?: AIChatHistoryTurn[];
  pageContext?: AIPageContext;
  systemPromptExtra?: string;
  taskGuidance?: string;
  extraCitations?: AIResponse['citations'];
  fallbackVisualization?: AIVisualization;
  mapAction?: AIMapAction | null;
  enableTools?: boolean;
  cacheable?: boolean;
}

function buildCacheKey(opts: OrchestrateOptions, contextLabel: string, model: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        q: opts.question.toLowerCase(),
        ctx: contextLabel,
        guidance: opts.taskGuidance ?? '',
        model,
      })
    )
    .digest('hex');
  return `ai:${hash}`;
}

export async function orchestrateAIRequest(opts: OrchestrateOptions): Promise<AIResponse> {
  const config = loadAIConfig();
  const provider = createAIProvider(config);
  const resolvedContext = await resolveVerifiedPageContext(opts.pageContext);

  const canCache = opts.cacheable !== false && (!opts.history || opts.history.length === 0);
  const cacheKey = canCache ? buildCacheKey(opts, resolvedContext.label, provider.model) : null;

  if (cacheKey) {
    const cached = aiResponseCache.get(cacheKey) as AIResponse | null;
    if (cached) {
      return {
        ...cached,
        usage: {
          ...cached.usage,
          cached: true,
        },
      };
    }
  }

  const retrieved = await retrieveGroundedContextForQuery(opts.question, resolvedContext);
  const userPrompt = buildGroundedUserPrompt({
    question: opts.question,
    pageContext: resolvedContext,
    retrieved,
    extraGuidance: opts.taskGuidance,
  });

  const systemInstruction = opts.systemPromptExtra
    ? `${JANATANTRA_SYSTEM_PROMPT}\n\n${opts.systemPromptExtra}`
    : JANATANTRA_SYSTEM_PROMPT;

  const startMs = Date.now();
  const providerResult = await provider.generate({
    systemInstruction,
    userPrompt,
    history: opts.history,
    tools: opts.enableTools !== false ? getControlledToolList() : [],
    executeTool: executeControlledTool,
    maxOutputTokens: config.maxOutputTokens,
    timeoutMs: config.requestTimeoutMs,
  });

  incrementDailyUsage();

  // Extract mapAction if queryPoliticalMapData tool ran
  let resolvedMapAction = opts.mapAction ?? null;
  if (!resolvedMapAction) {
    for (const tr of providerResult.toolResults) {
      if (
        tr.toolName === 'queryPoliticalMapData' &&
        tr.data &&
        typeof tr.data === 'object' &&
        'mapAction' in (tr.data as Record<string, unknown>)
      ) {
        resolvedMapAction = ((tr.data as Record<string, unknown>).mapAction as AIMapAction) ?? null;
      }
    }
  }

  const allCitations = buildCitationsFromEvidence(
    [...resolvedContext.contextCitations, ...(opts.extraCitations ?? [])],
    retrieved.citations,
    providerResult.toolResults
  );

  const validated = validateAndNormalizeAIResponse({
    parsedJson: providerResult.parsedJson,
    rawText: providerResult.rawText,
    citations: allCitations,
    usage: {
      ...providerResult.usage,
      cached: false,
    },
    mapAction: resolvedMapAction,
    toolsExecuted: providerResult.toolsExecuted,
    fallbackVisualization: opts.fallbackVisualization,
  });

  aiLogger.info('ai_orchestration_complete', {
    provider: provider.name,
    model: provider.model,
    durationMs: Date.now() - startMs,
    toolsExecuted: providerResult.toolsExecuted.join(','),
    citationsCount: validated.citations.length,
    inputTokens: validated.usage.inputTokens,
    outputTokens: validated.usage.outputTokens,
  });

  if (cacheKey) {
    aiResponseCache.set(cacheKey, validated, config.cacheTtlMs);
  }

  return validated;
}
