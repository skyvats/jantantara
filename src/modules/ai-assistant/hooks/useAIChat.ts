import { useCallback, useEffect, useRef, useState } from 'react';
import { aiApi, AIApiClientError } from '../../../services/aiApi';
import type {
  AIChatHistoryTurn,
  AIFeedbackRating,
  AIPageContext,
  AIResponse,
  AIStatusPayload,
  ChatThreadMessage,
} from '../types/ai';

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useAIChat(pageContext: AIPageContext) {
  const [messages, setMessages] = useState<ChatThreadMessage[]>([]);
  const [status, setStatus] = useState<AIStatusPayload | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const data = await aiApi.getStatus();
      setStatus(data);
      setStatusError(null);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to reach AI status endpoint.');
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const appendAssistantResponse = useCallback((response: AIResponse) => {
    const assistantMsg: ChatThreadMessage = {
      id: createId('asst'),
      role: 'assistant',
      text: response.answer,
      timestamp: new Date().toISOString(),
      response,
    };
    setMessages((prev) => [...prev, assistantMsg]);
  }, []);

  const appendAssistantError = useCallback((err: unknown) => {
    const code = err instanceof AIApiClientError ? err.code : 'AI_ERROR';
    const message =
      err instanceof Error ? err.message : 'Unable to complete AI request right now.';
    const errorMsg: ChatThreadMessage = {
      id: createId('err'),
      role: 'assistant',
      text: message,
      timestamp: new Date().toISOString(),
      error: { code, message },
    };
    setMessages((prev) => [...prev, errorMsg]);
  }, []);

  const sendMessage = useCallback(
    async (rawText: string, overrideContext?: AIPageContext) => {
      const trimmed = rawText.trim();
      if (!trimmed || isSending) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const userMsg: ChatThreadMessage = {
        id: createId('usr'),
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
      };

      const history: AIChatHistoryTurn[] = messages
        .filter((m) => !m.error)
        .slice(-10)
        .map((m) => ({
          role: m.role,
          content: m.role === 'assistant' ? m.response?.summary || m.text : m.text,
        }));

      setMessages((prev) => [...prev, userMsg]);
      setIsSending(true);

      try {
        const response = await aiApi.chat({
          message: trimmed,
          history,
          pageContext: overrideContext ?? pageContext,
          signal: controller.signal,
        });
        appendAssistantResponse(response);
        void refreshStatus();
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        appendAssistantError(err);
      } finally {
        setIsSending(false);
      }
    },
    [appendAssistantError, appendAssistantResponse, isSending, messages, pageContext, refreshStatus]
  );

  const runMapQuery = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (!trimmed || isSending) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setMessages((prev) => [
        ...prev,
        {
          id: createId('usr'),
          role: 'user',
          text: `[Map Query] ${trimmed}`,
          timestamp: new Date().toISOString(),
        },
      ]);
      setIsSending(true);

      try {
        const response = await aiApi.queryMap({
          query: trimmed,
          layer: (pageContext.activeGeoLayer as 'states' | 'lok_sabha' | 'districts' | 'assembly') || 'states',
          stateId: pageContext.stateId || undefined,
          mode: pageContext.mode || 'citizen',
          signal: controller.signal,
        });
        appendAssistantResponse(response);
        void refreshStatus();
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        appendAssistantError(err);
      } finally {
        setIsSending(false);
      }
    },
    [appendAssistantError, appendAssistantResponse, isSending, pageContext, refreshStatus]
  );

  const setFeedback = useCallback((messageId: string, rating: AIFeedbackRating, note?: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback: { rating, note } } : m))
    );
  }, []);

  const clearConversation = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setIsSending(false);
  }, []);

  return {
    messages,
    status,
    statusError,
    isSending,
    sendMessage,
    runMapQuery,
    setFeedback,
    clearConversation,
    refreshStatus,
  };
}
