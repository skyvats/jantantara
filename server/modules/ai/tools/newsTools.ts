import {
  getCivicNewsFeed,
  getLatestPoliticalNews,
  getPoliticalReactions,
  getTopicById,
  getTrendingTopics,
} from '../../../services/newsFeedService.js';
import type { NewsFeedCategory } from '../../../../src/types/domain.js';
import type { AICitation, AIToolDefinition } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';

function nowIso() {
  return new Date().toISOString();
}

export const newsTools: AIToolDefinition[] = [
  {
    name: 'getLatestCivicNews',
    description:
      'Fetch latest verified Indian civic & political RSS headlines filtered by category, query, state, or leader.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: {
          type: 'STRING',
          description: 'News category filter.',
          enum: ['all', 'eci-sir', 'parliament', 'leaders', 'state', 'elections', 'judiciary', 'policy'],
        },
        query: { type: 'STRING', description: 'Optional keyword or leader name.' },
        stateId: { type: 'STRING', description: 'Optional State/UT ID.' },
        limit: { type: 'INTEGER', description: 'Max items (1-15).' },
      },
    },
    execute: async (args) => {
      const category = (typeof args.category === 'string' ? args.category : 'all') as NewsFeedCategory;
      const q = typeof args.query === 'string' ? args.query : undefined;
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      const limit = typeof args.limit === 'number' ? Math.min(15, args.limit) : 8;

      const payload = await getLatestPoliticalNews({ category, q, stateId, limit });
      const items = payload.items.slice(0, limit).map((item) => ({
        id: item.id,
        title: item.title,
        summary: item.summary,
        sourceName: item.sourceName,
        sourceUrl: item.sourceUrl,
        publishedAt: item.publishedAt,
        category: item.category,
        articleType: item.articleType,
      }));

      const citations: AICitation[] = items.slice(0, 6).map((item) => ({
        title: item.title,
        url: item.sourceUrl,
        publisher: item.sourceName,
        sourceType: 'news',
        publishedAt: item.publishedAt,
        retrievedAt: nowIso(),
      }));

      return {
        toolName: 'getLatestCivicNews',
        summary: `Retrieved ${items.length} recent news reports (${payload.source}).`,
        data: { source: payload.source, items },
        citations,
        epistemicNote: 'News items reflect publisher reporting and should not be treated as official statutory notifications unless corroborated by ECI/Sansad.',
      };
    },
  },
  {
    name: 'getTrendingPoliticalTopics',
    description:
      'Retrieve multi-source clustered trending political topics in India with neutral summaries, timelines, official announcements, and attributed multi-party reactions.',
    parameters: {
      type: 'OBJECT',
      properties: {
        topicId: { type: 'STRING', description: 'Optional specific topic ID to inspect.' },
        category: { type: 'STRING', description: 'Optional topic category.' },
      },
    },
    execute: async (args) => {
      const topicId = typeof args.topicId === 'string' ? args.topicId : undefined;
      if (topicId) {
        const topic = await getTopicById(topicId);
        if (!topic) {
          return {
            toolName: 'getTrendingPoliticalTopics',
            summary: `Topic "${topicId}" was not found.`,
            data: null,
            citations: [],
          };
        }
        const citations: AICitation[] = topic.sources.slice(0, 5).map((s) => ({
          title: `${topic.title} — ${s.name}`,
          url: s.url,
          publisher: s.name,
          sourceType: 'news',
          publishedAt: topic.lastUpdated,
          retrievedAt: nowIso(),
        }));
        return {
          toolName: 'getTrendingPoliticalTopics',
          summary: `Loaded trending topic "${topic.title}".`,
          data: topic,
          citations,
        };
      }

      const topics = await getTrendingTopics();
      const reactions = await getPoliticalReactions();
      const fallbackFeed = topics.length === 0 ? await getCivicNewsFeed({ limit: 5 }) : null;

      const citations: AICitation[] = topics.slice(0, 4).flatMap((t) =>
        t.sources.slice(0, 1).map((s) => ({
          title: t.title,
          url: s.url,
          publisher: s.name,
          sourceType: 'news' as const,
          publishedAt: t.lastUpdated,
          retrievedAt: nowIso(),
        }))
      );

      return {
        toolName: 'getTrendingPoliticalTopics',
        summary: `Retrieved ${topics.length} multi-source political topics and ${reactions.length} attributed reactions.`,
        data: {
          topics: topics.slice(0, 6).map((t) => ({
            id: t.id,
            title: t.title,
            category: t.category,
            neutralSummary: t.neutralSummary,
            whyItMatters: t.whyItMatters,
            governmentPosition: t.governmentPosition,
            oppositionPosition: t.oppositionPosition,
            recencyLabel: t.recencyLabel,
          })),
          recentReactions: reactions.slice(0, 6),
          fallbackFeedCount: fallbackFeed?.items.length ?? 0,
        },
        citations,
      };
    },
  },
];
