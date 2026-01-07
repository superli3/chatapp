import { Ollama } from 'ollama';
import type { LLMProvider, Message, Model } from '../types.js';
import { getOllamaBaseUrl } from '../services/settings.js';

export class OllamaProvider implements LLMProvider {
  id = 'ollama';
  name = 'Ollama (Local)';
  supportsFiles = true;
  supportedFileTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  models: Model[] = [];

  private client: Ollama | null = null;

  async isConfigured(): Promise<boolean> {
    try {
      const client = await this.getClient();
      await client.list();
      return true;
    } catch {
      return false;
    }
  }

  private async getClient(): Promise<Ollama> {
    const baseUrl = await getOllamaBaseUrl();
    if (!this.client) {
      this.client = new Ollama({ host: baseUrl });
    }
    return this.client;
  }

  async getAvailableModels(): Promise<Model[]> {
    try {
      const client = await this.getClient();
      const response = await client.list();

      this.models = response.models.map((m) => ({
        id: m.name,
        name: m.name,
        supportsVision: this.isVisionModel(m.name),
      }));

      return this.models;
    } catch (error) {
      console.error('Failed to fetch Ollama models:', error);
      return [];
    }
  }

  private isVisionModel(modelName: string): boolean {
    const visionModels = ['llava', 'bakllava', 'moondream', 'llama3.2-vision'];
    return visionModels.some((v) => modelName.toLowerCase().includes(v));
  }

  async sendMessage(
    messages: Message[],
    model: string,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    const client = await this.getClient();

    const ollamaMessages = messages.map((msg) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
      images: msg.files
        ?.filter((f) => f.type.startsWith('image/') && f.base64)
        .map((f) => f.base64 as string),
    }));

    const response = await client.chat({
      model,
      messages: ollamaMessages,
      stream: true,
    });

    let fullResponse = '';

    for await (const part of response) {
      fullResponse += part.message.content;
      onChunk(part.message.content);
    }

    return fullResponse;
  }
}

export const ollamaProvider = new OllamaProvider();
