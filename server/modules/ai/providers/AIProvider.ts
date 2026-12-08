import type { AIChatHistoryTurn, AIToolDefinition, AIToolResult, AIUsage } from '../types/ai.types.js';

export interface AIProviderGenerateOptions {
  systemInstruction: string;
  userPrompt: string;
  history?: AIChatHistoryTurn[];
  responseJsonSchema?: unknown;
  tools?: AIToolDefinition[];
  executeTool?: (name: string, args: Record<string, unknown>) => Promise<AIToolResult>;
  maxToolRounds?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export interface AIProviderResult {
  rawText: string;
  parsedJson: Record<string, unknown> | null;
  usage: AIUsage;
  toolResults: AIToolResult[];
  toolsExecuted: string[];
}

export interface AIProviderHealth {
  provider: string;
  model: string;
  configured: boolean;
  ready: boolean;
  message: string;
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  healthCheck(): AIProviderHealth;
  generate(options: AIProviderGenerateOptions): Promise<AIProviderResult>;
}
