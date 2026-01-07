import Anthropic from '@anthropic-ai/sdk';
import type { LLMProvider, Message, Model } from '../types.js';
import { getApiKey } from '../services/settings.js';

type ContentBlock = Anthropic.TextBlockParam | Anthropic.ImageBlockParam;

export class AnthropicProvider implements LLMProvider {
  id = 'anthropic';
  name = 'Anthropic';
  supportsFiles = true;
  supportedFileTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
  models: Model[] = [
    { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4', supportsVision: true },
    { id: 'claude-opus-4-20250514', name: 'Claude Opus 4', supportsVision: true },
    { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', supportsVision: true },
  ];

  private client: Anthropic | null = null;

  async isConfigured(): Promise<boolean> {
    const apiKey = await getApiKey('anthropic');
    return !!apiKey;
  }

  private async getClient(): Promise<Anthropic> {
    const apiKey = await getApiKey('anthropic');
    if (!apiKey) {
      throw new Error('Anthropic API key not configured');
    }
    if (!this.client) {
      this.client = new Anthropic({ apiKey });
    }
    return this.client;
  }

  async sendMessage(
    messages: Message[],
    model: string,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    const client = await this.getClient();

    const anthropicMessages: Anthropic.MessageParam[] = messages.map((msg) => ({
      role: msg.role,
      content: this.formatContent(msg),
    }));

    const stream = client.messages.stream({
      model,
      max_tokens: 8192,
      messages: anthropicMessages,
    });

    let fullResponse = '';

    for await (const event of stream) {
      if (event.type === 'content_block_delta') {
        const delta = event.delta;
        if ('text' in delta) {
          fullResponse += delta.text;
          onChunk(delta.text);
        }
      }
    }

    return fullResponse;
  }

  private formatContent(message: Message): string | ContentBlock[] {
    if (!message.files || message.files.length === 0) {
      return message.content;
    }

    const content: ContentBlock[] = [];

    // Add files
    for (const file of message.files) {
      if (file.base64 && file.type.startsWith('image/')) {
        content.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: file.type as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
            data: file.base64,
          },
        });
      } else if (file.extractedText) {
        // For PDFs and other files, use extracted text
        content.push({
          type: 'text',
          text: `[Content from ${file.name}]:\n${file.extractedText}`,
        });
      }
    }

    // Add the user's message text
    if (message.content) {
      content.push({
        type: 'text',
        text: message.content,
      });
    }

    return content;
  }
}

export const anthropicProvider = new AnthropicProvider();
