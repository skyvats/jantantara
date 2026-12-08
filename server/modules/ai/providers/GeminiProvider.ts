import { GoogleGenAI, type Content, type GenerateContentResponse, type Schema } from '@google/genai';
import { AIModuleError } from '../../../middleware/errorHandler.js';
import type { AIConfig } from '../../../shared/config/aiConfig.js';
import { aiLogger } from '../../../shared/logger/aiLogger.js';
import { AI_RESPONSE_GEMINI_SCHEMA, toGeminiFunctionDeclarations } from '../schemas/aiResponseSchema.js';
import type { AIToolResult } from '../types/ai.types.js';
import type {
  AIProvider,
  AIProviderGenerateOptions,
  AIProviderHealth,
  AIProviderResult,
} from './AIProvider.js';

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(
        new AIModuleError(
          504,
          'AI_PROVIDER_TIMEOUT',
          `The AI request timed out after ${Math.round(timeoutMs / 1000)} seconds. Please try a narrower query.`,
          `Timeout during ${label}`
        )
      );
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function tryParseJsonObject(raw: string | undefined): Record<string, unknown> | null {
  if (!raw || !raw.trim()) return null;
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  }
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export class GeminiProvider implements AIProvider {
  public readonly name = 'gemini';
  public readonly model: string;
  private readonly config: AIConfig;
  private client: GoogleGenAI | null = null;

  constructor(config: AIConfig) {
    this.config = config;
    this.model = config.geminiModel;
  }

  public isConfigured(): boolean {
    return (
      Boolean(this.config.geminiApiKey) &&
      this.config.geminiApiKey !== 'MY_GEMINI_API_KEY' &&
      this.config.geminiApiKey.length >= 10
    );
  }

  public healthCheck(): AIProviderHealth {
    if (!this.config.aiEnabled) {
      return {
        provider: this.name,
        model: this.model,
        configured: this.isConfigured(),
        ready: false,
        message: 'AI features are disabled by server configuration (AI_ENABLED=false).',
      };
    }
    if (!this.isConfigured()) {
      return {
        provider: this.name,
        model: this.model,
        configured: false,
        ready: false,
        message:
          'GEMINI_API_KEY is not configured on the backend server. Add GEMINI_API_KEY in Settings > Secrets or server environment variables.',
      };
    }
    return {
      provider: this.name,
      model: this.model,
      configured: true,
      ready: true,
      message: `Gemini provider ready (${this.model}).`,
    };
  }

  private getClient(): GoogleGenAI {
    if (!this.isConfigured()) {
      throw new AIModuleError(
        503,
        'AI_NOT_CONFIGURED',
        'Gemini AI is not configured yet on the server (missing GEMINI_API_KEY). Add GEMINI_API_KEY in Settings > Secrets to enable Ask Janatantra, while all verified JANATANTRA tables and maps continue working normally.'
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({
        apiKey: this.config.geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return this.client;
  }

  private mapProviderError(err: unknown): never {
    if (err instanceof AIModuleError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    const upper = msg.toUpperCase();

    if (upper.includes('LEAKED')) {
      throw new AIModuleError(
        503,
        'GEMINI_KEY_REVOKED',
        'The configured Gemini API key was rejected because it was reported as leaked. Create a fresh API key in Google AI Studio and set GEMINI_API_KEY in Settings > Secrets (or your server .env).',
        msg
      );
    }
    if (upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED') || upper.includes('403') || upper.includes('401')) {
      throw new AIModuleError(
        503,
        'GEMINI_AUTH_ERROR',
        'Gemini API rejected the configured server credentials. Please verify GEMINI_API_KEY in Settings > Secrets.',
        msg
      );
    }
    if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429') || upper.includes('QUOTA')) {
      throw new AIModuleError(
        429,
        'GEMINI_QUOTA_EXCEEDED',
        'Gemini API quota limit reached for the configured project. Wait briefly or check your Gemini quota / billing settings.',
        msg
      );
    }
    if (upper.includes('NOT_FOUND') || upper.includes('404')) {
      throw new AIModuleError(
        502,
        'GEMINI_MODEL_NOT_FOUND',
        `Configured Gemini model "${this.model}" was not found or is unavailable for this account.`,
        msg
      );
    }
    throw new AIModuleError(
      502,
      'GEMINI_UPSTREAM_ERROR',
      'Unable to complete the AI request with Gemini right now. Please retry shortly.',
      msg
    );
  }

  public async generate(options: AIProviderGenerateOptions): Promise<AIProviderResult> {
    if (!this.config.aiEnabled) {
      throw new AIModuleError(
        503,
        'AI_DISABLED',
        'AI Assistant is currently disabled by server configuration.'
      );
    }

    const ai = this.getClient();
    const timeoutMs = options.timeoutMs ?? this.config.requestTimeoutMs;
    const maxOutputTokens = options.maxOutputTokens ?? this.config.maxOutputTokens;
    const maxRounds = options.maxToolRounds ?? 4;

    const historyContents: Content[] = (options.history ?? []).slice(-10).map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    }));

    const contents: Content[] = [
      ...historyContents,
      { role: 'user', parts: [{ text: options.userPrompt }] },
    ];

    const declarations =
      options.tools && options.tools.length > 0 ? toGeminiFunctionDeclarations(options.tools) : [];

    const toolResults: AIToolResult[] = [];
    const toolsExecuted: string[] = [];
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let hasUsage = false;

    const accumulateUsage = (resp: GenerateContentResponse) => {
      const um = resp.usageMetadata;
      if (um) {
        hasUsage = true;
        totalInputTokens += um.promptTokenCount ?? 0;
        totalOutputTokens += um.candidatesTokenCount ?? 0;
      }
    };

    try {
      let round = 0;
      let latestResponse: GenerateContentResponse | null = null;

      // Tool-calling loop
      while (round < maxRounds) {
        round += 1;
        const callToolsThisRound = declarations.length > 0;
        const resp = await withTimeout(
          ai.models.generateContent({
            model: this.model,
            contents,
            config: {
              systemInstruction: options.systemInstruction,
              maxOutputTokens,
              ...(callToolsThisRound
                ? { tools: [{ functionDeclarations: declarations }] }
                : {
                    responseMimeType: 'application/json',
                    responseSchema: (options.responseJsonSchema as Schema) ?? AI_RESPONSE_GEMINI_SCHEMA,
                  }),
            },
          }),
          timeoutMs,
          `gemini-round-${round}`
        );

        accumulateUsage(resp);
        latestResponse = resp;

        const fnCalls = resp.functionCalls;
        const modelContent = resp.candidates?.[0]?.content;

        if (fnCalls && fnCalls.length > 0 && options.executeTool && modelContent) {
          contents.push(modelContent);
          const responseParts = [];
          for (const call of fnCalls) {
            const fnName = call.name || '';
            const fnArgs = (call.args && typeof call.args === 'object' ? call.args : {}) as Record<
              string,
              unknown
            >;
            let toolOutcome: Record<string, unknown>;
            try {
              const result = await options.executeTool(fnName, fnArgs);
              toolResults.push(result);
              if (!toolsExecuted.includes(fnName)) {
                toolsExecuted.push(fnName);
              }
              toolOutcome = {
                ok: true,
                summary: result.summary,
                data: result.data,
                citations: result.citations,
                epistemicNote: result.epistemicNote ?? null,
              };
            } catch (toolErr) {
              const errMsg = toolErr instanceof Error ? toolErr.message : 'Tool execution rejected';
              aiLogger.warn('ai_tool_rejected', { tool: fnName, reason: errMsg });
              toolOutcome = {
                ok: false,
                error: errMsg,
              };
            }

            responseParts.push({
              functionResponse: {
                id: call.id,
                name: fnName,
                response: toolOutcome,
              },
            });
          }

          contents.push({
            role: 'user',
            parts: responseParts,
          });
          continue;
        }

        break;
      }

      // If final output from tool-calling turn isn't valid structured JSON yet, perform a strict JSON structuring pass
      let rawText = (latestResponse?.text ?? '').trim();
      let parsedJson = tryParseJsonObject(rawText);

      if (!parsedJson) {
        const finalizePrompt = rawText
          ? `Format the grounded answer below into the required JSON schema strictly without adding any new facts or invented citations.\n\nDraft Answer:\n${rawText}`
          : 'Synthesize the retrieved tool outputs above into the required JSON schema strictly.';

        const finalResp = await withTimeout(
          ai.models.generateContent({
            model: this.model,
            contents: [...contents, { role: 'user', parts: [{ text: finalizePrompt }] }],
            config: {
              systemInstruction: options.systemInstruction,
              maxOutputTokens,
              responseMimeType: 'application/json',
              responseSchema: (options.responseJsonSchema as Schema) ?? AI_RESPONSE_GEMINI_SCHEMA,
            },
          }),
          timeoutMs,
          'gemini-json-finalize'
        );
        accumulateUsage(finalResp);
        rawText = (finalResp.text ?? rawText).trim();
        parsedJson = tryParseJsonObject(rawText);
      }

      return {
        rawText,
        parsedJson,
        usage: {
          inputTokens: hasUsage ? totalInputTokens : null,
          outputTokens: hasUsage ? totalOutputTokens : null,
          model: this.model,
          provider: this.name,
        },
        toolResults,
        toolsExecuted,
      };
    } catch (err) {
      this.mapProviderError(err);
    }
  }
}
