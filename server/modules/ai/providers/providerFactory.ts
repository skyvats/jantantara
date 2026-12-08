import { AIModuleError } from '../../../middleware/errorHandler.js';
import { loadAIConfig, type AIConfig } from '../../../shared/config/aiConfig.js';
import type { AIProvider } from './AIProvider.js';
import { GeminiProvider } from './GeminiProvider.js';

let overrideProvider: AIProvider | null = null;

export function setAIProviderForTest(provider: AIProvider | null): void {
  overrideProvider = provider;
}

export function createAIProvider(customConfig?: AIConfig): AIProvider {
  if (overrideProvider) return overrideProvider;

  const config = customConfig ?? loadAIConfig();
  switch (config.provider) {
    case 'gemini':
      return new GeminiProvider(config);
    case 'openai':
    case 'anthropic':
    case 'local':
      throw new AIModuleError(
        501,
        'PROVIDER_NOT_IMPLEMENTED',
        `Provider "${config.provider}" adapter is reserved for multi-provider expansion. Set AI_PROVIDER=gemini to use the active Gemini adapter.`
      );
    default:
      return new GeminiProvider(config);
  }
}
