import { GoogleGenerativeAI, Part, Content } from '@google/generative-ai';
import type { LLMProvider, Message, Model, FileAttachment } from '../types.js';
import { getApiKey } from '../services/settings.js';

export class GeminiProvider implements LLMProvider {
  id = 'gemini';
  name = 'Google Gemini';
  supportsFiles = true;
  supportedFileTypes = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'text/plain',
    'text/html',
    'text/css',
    'text/javascript',
    'application/json',
  ];
  models: Model[] = [
    { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash', supportsVision: true },
    { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', supportsVision: true },
    { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', supportsVision: true },
  ];

  private client: GoogleGenerativeAI | null = null;

  async isConfigured(): Promise<boolean> {
    const apiKey = await getApiKey('gemini');
    return !!apiKey;
  }

  private async getClient(): Promise<GoogleGenerativeAI> {
    const apiKey = await getApiKey('gemini');
    if (!apiKey) {
      throw new Error('Gemini API key not configured');
    }
    if (!this.client) {
      this.client = new GoogleGenerativeAI(apiKey);
    }
    return this.client;
  }

  async sendMessage(
    messages: Message[],
    model: string,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    const client = await this.getClient();
    const genModel = client.getGenerativeModel({ model });

    // Convert messages to Gemini format
    const history: Content[] = [];
    let currentPrompt: Part[] = [];

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const parts = this.formatParts(msg);

      if (i === messages.length - 1 && msg.role === 'user') {
        // Last message is the current prompt
        currentPrompt = parts;
      } else {
        history.push({
          role: msg.role === 'user' ? 'user' : 'model',
          parts,
        });
      }
    }

    const chat = genModel.startChat({ history });
    const result = await chat.sendMessageStream(currentPrompt);

    let fullResponse = '';

    for await (const chunk of result.stream) {
      const text = chunk.text();
      fullResponse += text;
      onChunk(text);
    }

    return fullResponse;
  }

  private formatParts(message: Message): Part[] {
    const parts: Part[] = [];

    // Add files
    if (message.files) {
      for (const file of message.files) {
        if (file.base64) {
          parts.push({
            inlineData: {
              mimeType: file.type,
              data: file.base64,
            },
          });
        } else if (file.extractedText) {
          parts.push({
            text: `[Content from ${file.name}]:\n${file.extractedText}`,
          });
        }
      }
    }

    // Add text content
    if (message.content) {
      parts.push({ text: message.content });
    }

    return parts;
  }
}

export const geminiProvider = new GeminiProvider();
