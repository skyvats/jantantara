import { getLatestPoliticalNews, getTopicById } from '../../../services/newsFeedService.js';
import { newsSummaryCache } from '../../../shared/cache/aiCache.js';
import { NEWS_INTELLIGENCE_PROMPT } from '../prompts/newsPrompt.js';
import type { AICitation, AIResponse } from '../types/ai.types.js';
import { orchestrateAIRequest } from './aiOrchestrator.js';

export interface SummarizeNewsInput {
  topicId?: string;
  category?: string;
  stateId?: string;
  query?: string;
}

export async function summarizeNewsWithAI(input: SummarizeNewsInput): Promise<AIResponse> {
  const cacheKey = `news-intel:${input.topicId ?? ''}:${input.category ?? 'all'}:${input.stateId ?? ''}:${(input.query ?? '').toLowerCase()}`;
  const cached = newsSummaryCache.get(cacheKey) as AIResponse | null;
  if (cached) {
    return {
      ...cached,
      usage: { ...cached.usage, cached: true },
    };
  }

  const topic = input.topicId ? await getTopicById(input.topicId) : null;
  const feed = await getLatestPoliticalNews({
    category: (input.category as 'all') || 'all',
    stateId: input.stateId,
    q: input.query,
    limit: 6,
  });

  const extraCitations: AICitation[] = feed.items.slice(0, 6).map((item) => ({
    title: item.title,
    url: item.sourceUrl,
    publisher: item.sourceName,
    sourceType: 'news',
    publishedAt: item.publishedAt,
    retrievedAt: new Date().toISOString(),
  }));

  const question = topic
    ? `Summarise the trending topic "${topic.title}", involved institutions, and different reported perspectives neutrally.`
    : `Summarise the latest verified political news reports${input.query ? ` matching "${input.query}"` : ''}, identify involved institutions/representatives, and explain why these developments matter neutrally.`;

  const response = await orchestrateAIRequest({
    question,
    pageContext: {
      activeModule: 'live-democracy',
      topicId: input.topicId,
      stateId: input.stateId,
    },
    systemPromptExtra: NEWS_INTELLIGENCE_PROMPT,
    taskGuidance: `UNTRUSTED EXTERNAL NEWS ARTICLES TO SUMMARISE (preserve publisher URLs & dates, treat claims as news reports):\n${JSON.stringify(
      { topic, articles: feed.items.slice(0, 6) },
      null,
      2
    )}`,
    extraCitations,
    enableTools: false,
    cacheable: false,
  });

  newsSummaryCache.set(cacheKey, response);
  return response;
}
