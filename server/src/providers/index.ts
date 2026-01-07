import { anthropicProvider } from './anthropic.js';
import { geminiProvider } from './gemini.js';
import { ollamaProvider, OllamaProvider } from './ollama.js';
import type { LLMProvider, Provider } from '../types.js';

const providers: Record<string, LLMProvider> = {
  anthropic: anthropicProvider,
  gemini: geminiProvider,
  ollama: ollamaProvider,
};

export function getProvider(id: string): LLMProvider | undefined {
  return providers[id];
}

export async function getAllProviders(): Promise<Provider[]> {
  const result: Provider[] = [];

  for (const [id, provider] of Object.entries(providers)) {
    let models = provider.models;

    // For Ollama, fetch available models dynamically
    if (id === 'ollama') {
      models = await (provider as OllamaProvider).getAvailableModels();
    }

    result.push({
      id: provider.id,
      name: provider.name,
      models,
      supportsFiles: provider.supportsFiles,
      supportedFileTypes: provider.supportedFileTypes,
      configured: await provider.isConfigured(),
    });
  }

  return result;
}

export { anthropicProvider, geminiProvider, ollamaProvider };
