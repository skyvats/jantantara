import {
  getParliamentBills,
  getParliamentSessions,
  getParliamentTimeline,
  getPoliticalTimeline,
} from '../../../services/parliamentService.js';
import type { AICitation, AIToolDefinition } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';

function nowIso() {
  return new Date().toISOString();
}

export const parliamentTools: AIToolDefinition[] = [
  {
    name: 'getParliamentActivity',
    description:
      'Retrieve current and scheduled Indian Parliamentary sessions (18th Lok Sabha / Rajya Sabha), PRS BillTrack legislation, key provisions, and recent legislative timeline.',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: { type: 'STRING', description: 'Optional bill status filter (e.g., Passed by Both Houses, Introduced, Pending).' },
        house: { type: 'STRING', description: 'Optional house filter (Lok Sabha or Rajya Sabha).' },
        query: { type: 'STRING', description: 'Optional keyword search across bill titles and ministries.' },
      },
    },
    execute: async (args) => {
      const status = typeof args.status === 'string' ? args.status : undefined;
      const house = typeof args.house === 'string' ? args.house : undefined;
      const q = typeof args.query === 'string' ? args.query : undefined;

      const [sessions, billsPayload, timeline] = await Promise.all([
        Promise.resolve(getParliamentSessions()),
        getParliamentBills({ status, house, q }),
        getParliamentTimeline(),
      ]);

      const topBills = billsPayload.items.slice(0, 10);
      const citations: AICitation[] = [
        {
          title: 'Digital Sansad Parliamentary Sessions & Bulletins',
          url: 'https://sansad.in/ls/bulletin',
          publisher: 'Parliament of India (Digital Sansad)',
          sourceType: 'official',
          publishedAt: '2026-12-06',
          retrievedAt: nowIso(),
        },
        ...topBills.slice(0, 4).map((b) => ({
          title: b.title,
          url: b.prsAnalysisUrl || b.officialPdfOrPageUrl,
          publisher: b.sourceName,
          sourceType: 'official' as const,
          publishedAt: b.lastUpdated,
          retrievedAt: nowIso(),
        })),
      ];

      return {
        toolName: 'getParliamentActivity',
        summary: `Loaded ${sessions.length} parliamentary sessions and ${topBills.length} matching bills (${billsPayload.source}).`,
        data: {
          sessions,
          billsSource: billsPayload.source,
          bills: topBills,
          parliamentTimeline: timeline.slice(0, 8),
        },
        citations,
      };
    },
  },
  {
    name: 'getPoliticalTimelineEvents',
    description:
      'Retrieve chronological verified political, judicial, electoral, and constitutional events across India.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: {
          type: 'STRING',
          description: 'Optional event category.',
          enum: ['National', 'State', 'Party', 'Parliament', 'Election', 'Judiciary', 'Constitutional'],
        },
        stateId: { type: 'STRING', description: 'Optional State/UT ID filter.' },
      },
    },
    execute: async (args) => {
      const category = typeof args.category === 'string' ? args.category : undefined;
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      const events = await getPoliticalTimeline({ category, stateId });
      const slice = events.slice(0, 10);

      return {
        toolName: 'getPoliticalTimelineEvents',
        summary: `Retrieved ${slice.length} chronological political timeline records.`,
        data: slice,
        citations: slice.slice(0, 4).map((e) => ({
          title: e.title,
          url: e.sourceUrl,
          publisher: e.authorityOrSource,
          sourceType: e.verificationBadge === 'Verified News Wire' ? 'news' : 'official',
          publishedAt: e.date,
          retrievedAt: nowIso(),
        })),
      };
    },
  },
];
