import 'dotenv/config';

export type AIProviderName = 'gemini' | 'openai' | 'anthropic' | 'local';

export interface AIConfig {
  aiEnabled: boolean;
  provider: AIProviderName;
  geminiApiKey: string;
  geminiModel: string;
  maxOutputTokens: number;
  requestTimeoutMs: number;
  dailyRequestLimit: number;
  allowedOrigins: string[];
  rateLimitWindowMs: number;
  rateLimitMaxPerWindow: number;
  cacheTtlMs: number;
}

const VALID_PROVIDERS = new Set<AIProviderName>(['gemini', 'openai', 'anthropic', 'local']);

const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

function parsePositiveInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(parsed, max);
}

export function loadAIConfig(): AIConfig {
  const rawProvider = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase() as AIProviderName;
  const provider: AIProviderName = VALID_PROVIDERS.has(rawProvider) ? rawProvider : 'gemini';

  const rawEnabled = (process.env.AI_ENABLED ?? 'true').trim().toLowerCase();
  const aiEnabled = rawEnabled !== 'false' && rawEnabled !== '0' && rawEnabled !== 'no';

  const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return {
    aiEnabled,
    provider,
    geminiApiKey,
    geminiModel,
    maxOutputTokens: parsePositiveInt(process.env.AI_MAX_OUTPUT_TOKENS, 2048, 256, 8192),
    requestTimeoutMs: parsePositiveInt(process.env.AI_REQUEST_TIMEOUT_MS, 25000, 3000, 90000),
    dailyRequestLimit: parsePositiveInt(process.env.AI_DAILY_REQUEST_LIMIT, 200, 10, 50000),
    allowedOrigins,
    rateLimitWindowMs: 60 * 1000,
    rateLimitMaxPerWindow: 20,
    cacheTtlMs: 5 * 60 * 1000,
  };
}
