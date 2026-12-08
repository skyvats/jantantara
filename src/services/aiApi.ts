import type {
  AIChatHistoryTurn,
  AIPageContext,
  AIResponse,
  AIStatusPayload,
} from '../modules/ai-assistant/types/ai';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class AIApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = 'AI_REQUEST_FAILED') {
    super(message);
    this.name = 'AIApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function postAIJson<T>(path: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg =
      payload?.error?.message ||
      payload?.answer ||
      `AI service returned HTTP ${res.status}.`;
    const errCode = payload?.error?.code || payload?.errorCode || `HTTP_${res.status}`;
    throw new AIApiClientError(errMsg, res.status, errCode);
  }
  return payload as T;
}

export const aiApi = {
  getStatus: async (): Promise<AIStatusPayload> => {
    const res = await fetch(`${API_BASE}/api/v1/ai/status`);
    if (!res.ok) {
      throw new AIApiClientError(`Unable to check AI status (${res.status}).`, res.status, 'STATUS_ERROR');
    }
    const json = await res.json();
    return json.data as AIStatusPayload;
  },

  chat: async (params: {
    message: string;
    history?: AIChatHistoryTurn[];
    pageContext?: AIPageContext;
    signal?: AbortSignal;
  }): Promise<AIResponse> =>
    postAIJson<AIResponse>(
      '/api/v1/ai/chat',
      {
        message: params.message,
        history: params.history ?? [],
        pageContext: params.pageContext,
      },
      params.signal
    ),

  analyzeElection: async (params: {
    electionId?: string;
    stateId?: string;
    question?: string;
    mode?: 'citizen' | 'research';
    signal?: AbortSignal;
  }): Promise<AIResponse> =>
    postAIJson<AIResponse>(
      '/api/v1/ai/analyze/election',
      {
        electionId: params.electionId,
        stateId: params.stateId,
        question: params.question,
        mode: params.mode,
      },
      params.signal
    ),

  summarizeNews: async (params: {
    topicId?: string;
    stateId?: string;
    category?: string;
    query?: string;
    mode?: 'citizen' | 'research';
    signal?: AbortSignal;
  }): Promise<AIResponse> =>
    postAIJson<AIResponse>(
      '/api/v1/ai/summarize/news',
      {
        topicId: params.topicId,
        stateId: params.stateId,
        category: params.category,
        query: params.query,
        mode: params.mode,
      },
      params.signal
    ),

  explainDocument: async (params: {
    documentTitle?: string;
    documentText: string;
    question?: string;
    mode?: 'citizen' | 'research';
    signal?: AbortSignal;
  }): Promise<AIResponse> =>
    postAIJson<AIResponse>(
      '/api/v1/ai/explain/document',
      {
        documentTitle: params.documentTitle,
        documentText: params.documentText,
        question: params.question,
        mode: params.mode,
      },
      params.signal
    ),

  queryMap: async (params: {
    query: string;
    layer?: 'states' | 'lok_sabha' | 'districts' | 'assembly';
    stateId?: string;
    mode?: 'citizen' | 'research';
    signal?: AbortSignal;
  }): Promise<AIResponse> =>
    postAIJson<AIResponse>(
      '/api/v1/ai/map/query',
      {
        query: params.query,
        layer: params.layer,
        stateId: params.stateId,
        mode: params.mode,
      },
      params.signal
    ),

  research: async (params: {
    question: string;
    stateIds?: string[];
    electionId?: string;
    scenario?: 'existing-1971' | 'illustrative-2026-bill' | 'census-2011-proportional';
    pageContext?: AIPageContext;
    signal?: AbortSignal;
  }): Promise<AIResponse> =>
    postAIJson<AIResponse>(
      '/api/v1/ai/research',
      {
        question: params.question,
        stateIds: params.stateIds,
        electionId: params.electionId,
        scenario: params.scenario,
        pageContext: params.pageContext,
      },
      params.signal
    ),
};
