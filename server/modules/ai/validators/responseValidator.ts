import type {
  AICitation,
  AIFindingItem,
  AIMapAction,
  AIResponse,
  AIUsage,
  AIVisualization,
  AIVisualizationType,
} from '../types/ai.types.js';

const ALLOWED_VIZ_TYPES = new Set<AIVisualizationType>([
  'none',
  'table',
  'bar',
  'line',
  'pie',
  'map',
]);

const ALLOWED_EPISTEMIC = new Set<AIFindingItem['epistemicType']>([
  'verified_official',
  'historical_record',
  'news_reported',
  'estimate',
  'ai_interpretation',
  'unavailable',
]);

const ALLOWED_MAP_OPS = new Set<AIMapAction['operation']>([
  'FILTER_CONSTITUENCIES',
  'HIGHLIGHT_STATE',
  'OPEN_LAYER',
  'COMPARE_STATES',
]);

export function sanitizeExternalUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeVisualization(raw: unknown): AIVisualization {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { type: 'none', data: null };
  }
  const obj = raw as Record<string, unknown>;
  const typeRaw = typeof obj.type === 'string' ? obj.type.trim().toLowerCase() : 'none';
  const type: AIVisualizationType = ALLOWED_VIZ_TYPES.has(typeRaw as AIVisualizationType)
    ? (typeRaw as AIVisualizationType)
    : 'none';

  if (type === 'none') {
    return { type: 'none', data: null };
  }

  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 140) : undefined;

  if (type === 'table') {
    const columns = Array.isArray(obj.columns)
      ? obj.columns.map((c) => String(c).slice(0, 60)).slice(0, 10)
      : [];
    const rows = Array.isArray(obj.rows)
      ? obj.rows
          .filter(Array.isArray)
          .slice(0, 30)
          .map((r) => r.slice(0, 10).map((cell) => (cell === null ? 'Not Available' : String(cell).slice(0, 160))))
      : [];
    if (columns.length === 0 || rows.length === 0) {
      return { type: 'none', data: null };
    }
    return {
      type: 'table',
      data: { title, columns, rows },
    };
  }

  if (type === 'bar' || type === 'line') {
    const categories = Array.isArray(obj.categories)
      ? obj.categories.map((c) => String(c).slice(0, 48)).slice(0, 25)
      : [];
    const seriesValues = Array.isArray(obj.seriesValues)
      ? obj.seriesValues.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0)).slice(0, 25)
      : [];
    const seriesName = typeof obj.seriesName === 'string' ? obj.seriesName.slice(0, 60) : 'Value';

    // Also support structured data.series shape if directly returned by deterministic services
    const nestedData =
      obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)
        ? (obj.data as Record<string, unknown>)
        : null;

    if (nestedData && Array.isArray(nestedData.categories) && Array.isArray(nestedData.series)) {
      return {
        type,
        data: {
          title: (nestedData.title as string | undefined) ?? title,
          xLabel: typeof nestedData.xLabel === 'string' ? nestedData.xLabel : undefined,
          yLabel: typeof nestedData.yLabel === 'string' ? nestedData.yLabel : undefined,
          categories: nestedData.categories.map((c) => String(c)).slice(0, 25),
          series: (nestedData.series as Array<Record<string, unknown>>).slice(0, 5).map((s) => ({
            name: String(s.name ?? 'Series').slice(0, 60),
            data: Array.isArray(s.data) ? s.data.map((n) => Number(n) || 0).slice(0, 25) : [],
            color: typeof s.color === 'string' ? s.color : undefined,
          })),
        },
      };
    }

    if (categories.length === 0 || seriesValues.length === 0) {
      return { type: 'none', data: null };
    }
    return {
      type,
      data: {
        title,
        categories,
        series: [{ name: seriesName, data: seriesValues.slice(0, categories.length) }],
      },
    };
  }

  if (type === 'pie') {
    const slicesRaw = Array.isArray(obj.slices)
      ? obj.slices
      : obj.data && typeof obj.data === 'object' && Array.isArray((obj.data as Record<string, unknown>).slices)
      ? ((obj.data as Record<string, unknown>).slices as unknown[])
      : [];
    const slices = slicesRaw
      .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
      .slice(0, 12)
      .map((s) => ({
        name: String(s.name ?? 'Item').slice(0, 48),
        value: Number(s.value) || 0,
      }))
      .filter((s) => s.value > 0);
    if (slices.length === 0) return { type: 'none', data: null };
    return { type: 'pie', data: { title, slices } };
  }

  return { type: 'map', data: { title } };
}

export function normalizeMapAction(raw: unknown): AIMapAction | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const op = typeof obj.operation === 'string' ? obj.operation : '';
  if (!ALLOWED_MAP_OPS.has(op as AIMapAction['operation'])) return null;

  const layer =
    obj.layer === 'lok_sabha' ||
    obj.layer === 'districts' ||
    obj.layer === 'assembly' ||
    obj.layer === 'states'
      ? obj.layer
      : 'states';

  const filtersRaw =
    obj.filters && typeof obj.filters === 'object' && !Array.isArray(obj.filters)
      ? (obj.filters as Record<string, unknown>)
      : {};

  return {
    operation: op as AIMapAction['operation'],
    layer,
    title: typeof obj.title === 'string' ? obj.title.slice(0, 120) : 'Map Highlight',
    filters: {
      stateId: typeof filtersRaw.stateId === 'string' ? filtersRaw.stateId : undefined,
      stateIds: Array.isArray(filtersRaw.stateIds)
        ? filtersRaw.stateIds.map((x) => String(x)).slice(0, 10)
        : undefined,
      partyCode: typeof filtersRaw.partyCode === 'string' ? filtersRaw.partyCode : undefined,
      marginBelow: typeof filtersRaw.marginBelow === 'number' ? filtersRaw.marginBelow : undefined,
      turnoutAbove: typeof filtersRaw.turnoutAbove === 'number' ? filtersRaw.turnoutAbove : undefined,
      category:
        filtersRaw.category === 'GEN' || filtersRaw.category === 'SC' || filtersRaw.category === 'ST'
          ? filtersRaw.category
          : undefined,
      metric:
        filtersRaw.metric === 'lokSabhaSeats' ||
        filtersRaw.metric === 'literacyRate2011' ||
        filtersRaw.metric === 'population2011'
          ? filtersRaw.metric
          : undefined,
      matchedIds: Array.isArray(filtersRaw.matchedIds)
        ? filtersRaw.matchedIds.map((x) => String(x)).slice(0, 200)
        : undefined,
      matchedCount: typeof filtersRaw.matchedCount === 'number' ? filtersRaw.matchedCount : undefined,
    },
  };
}

export function validateAndNormalizeAIResponse(args: {
  parsedJson: Record<string, unknown> | null;
  rawText: string;
  citations: AICitation[];
  usage: AIUsage;
  mapAction?: AIMapAction | null;
  toolsExecuted?: string[];
  fallbackVisualization?: AIVisualization;
}): AIResponse {
  const { parsedJson, rawText, citations, usage, mapAction = null, toolsExecuted = [], fallbackVisualization } = args;

  const statusRaw = parsedJson && typeof parsedJson.status === 'string' ? parsedJson.status : 'success';
  const status: AIResponse['status'] =
    statusRaw === 'partial' || statusRaw === 'error' ? statusRaw : 'success';

  const answer =
    (parsedJson && typeof parsedJson.answer === 'string' && parsedJson.answer.trim()) ||
    rawText.trim() ||
    'Unable to generate an explanation for the requested topic.';

  const summary =
    (parsedJson && typeof parsedJson.summary === 'string' && parsedJson.summary.trim()) ||
    answer.split(/(?<=[.!?])\s+/)[0]?.slice(0, 240) ||
    'Grounded response from JANATANTRA datasets.';

  const findings: AIFindingItem[] =
    parsedJson && Array.isArray(parsedJson.findings)
      ? parsedJson.findings
          .filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === 'object')
          .slice(0, 12)
          .map((f) => {
            const ep = typeof f.epistemicType === 'string' ? f.epistemicType : 'verified_official';
            return {
              label: String(f.label ?? 'Finding').slice(0, 120),
              value: String(f.value ?? 'Not Available').slice(0, 400),
              epistemicType: ALLOWED_EPISTEMIC.has(ep as AIFindingItem['epistemicType'])
                ? (ep as AIFindingItem['epistemicType'])
                : 'verified_official',
              sourceRef: typeof f.sourceRef === 'string' ? f.sourceRef.slice(0, 120) : undefined,
            };
          })
      : [];

  let visualization = normalizeVisualization(parsedJson?.visualization);
  if (visualization.type === 'none' && fallbackVisualization && fallbackVisualization.type !== 'none') {
    visualization = fallbackVisualization;
  }

  const limitations =
    parsedJson && Array.isArray(parsedJson.limitations)
      ? parsedJson.limitations.map((l) => String(l).slice(0, 280)).filter(Boolean).slice(0, 8)
      : [];

  const followUpSuggestions =
    parsedJson && Array.isArray(parsedJson.followUpSuggestions)
      ? parsedJson.followUpSuggestions.map((s) => String(s).slice(0, 140)).filter(Boolean).slice(0, 4)
      : undefined;

  // Enforce citations strictly originate from actual retrieved backend sources with safe URLs
  const cleanCitations: AICitation[] = citations.map((c) => ({
    title: String(c.title).slice(0, 200),
    url: sanitizeExternalUrl(c.url),
    publisher: String(c.publisher).slice(0, 120),
    sourceType: c.sourceType,
    publishedAt: c.publishedAt ?? null,
    retrievedAt: c.retrievedAt,
  }));

  return {
    status,
    answer,
    summary,
    findings,
    citations: cleanCitations,
    visualization,
    mapAction: normalizeMapAction(mapAction),
    limitations,
    usage,
    followUpSuggestions,
    toolsExecuted,
  };
}
