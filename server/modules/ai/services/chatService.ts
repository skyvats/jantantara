import type { AIChatRequestBody, AIResponse } from '../types/ai.types.js';
import { orchestrateAIRequest } from './aiOrchestrator.js';

export async function handleChatRequest(body: AIChatRequestBody): Promise<AIResponse> {
  return orchestrateAIRequest({
    question: body.message,
    history: body.history,
    pageContext: body.pageContext,
    enableTools: true,
    cacheable: !body.history || body.history.length === 0,
  });
}
