export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  files?: FileAttachment[];
}

export interface FileAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  path?: string;
  base64?: string;
  extractedText?: string;
}

export interface Conversation {
  id: string;
  title: string;
  provider: string;
  model: string;
  messages: Message[];
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  anthropicApiKey?: string;
  geminiApiKey?: string;
  ollamaBaseUrl?: string;
  defaultProvider?: string;
  defaultModel?: string;
}

export interface Provider {
  id: string;
  name: string;
  models: Model[];
  supportsFiles: boolean;
  supportedFileTypes: string[];
  configured: boolean;
}

export interface Model {
  id: string;
  name: string;
  supportsVision?: boolean;
}

export interface ChatRequest {
  conversationId: string;
  message: string;
  provider: string;
  model: string;
  files?: FileAttachment[];
}

export interface LLMProvider {
  id: string;
  name: string;
  models: Model[];
  supportsFiles: boolean;
  supportedFileTypes: string[];
  sendMessage(
    messages: Message[],
    model: string,
    onChunk: (chunk: string) => void
  ): Promise<string>;
  isConfigured(): Promise<boolean>;
}
