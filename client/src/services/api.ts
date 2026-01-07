import axios from 'axios';
import type { Conversation, Provider, Settings, FileAttachment } from '../types';

const api = axios.create({
  baseURL: '/api',
});

// Conversations
export async function listConversations(): Promise<Conversation[]> {
  const response = await api.get('/conversations');
  return response.data;
}

export async function getConversation(id: string): Promise<Conversation> {
  const response = await api.get(`/conversations/${id}`);
  return response.data;
}

export async function createConversation(
  provider: string,
  model: string,
  title?: string
): Promise<Conversation> {
  const response = await api.post('/conversations', { provider, model, title });
  return response.data;
}

export async function updateConversation(
  id: string,
  provider: string,
  model: string
): Promise<void> {
  await api.put(`/conversations/${id}`, { provider, model });
}

export async function deleteConversation(id: string): Promise<void> {
  await api.delete(`/conversations/${id}`);
}

// Chat with streaming
export interface ChatStreamCallbacks {
  onUserMessage: (message: { id: string; role: 'user'; content: string; timestamp: string }) => void;
  onChunk: (chunk: string) => void;
  onDone: (message: { id: string; role: 'assistant'; content: string; timestamp: string }) => void;
  onError: (error: string) => void;
}

export function sendChatMessage(
  conversationId: string,
  message: string,
  provider: string,
  model: string,
  files: FileAttachment[] | undefined,
  callbacks: ChatStreamCallbacks
): () => void {
  const controller = new AbortController();

  fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversationId, message, provider, model, files }),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        const error = await response.json();
        callbacks.onError(error.error || 'Request failed');
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        callbacks.onError('No response body');
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              switch (data.type) {
                case 'user_message':
                  callbacks.onUserMessage(data.message);
                  break;
                case 'chunk':
                  callbacks.onChunk(data.content);
                  break;
                case 'done':
                  callbacks.onDone(data.message);
                  break;
                case 'error':
                  callbacks.onError(data.error);
                  break;
              }
            } catch (e) {
              console.error('Parse error:', e);
            }
          }
        }
      }
    })
    .catch((error) => {
      if (error.name !== 'AbortError') {
        callbacks.onError(error.message);
      }
    });

  return () => controller.abort();
}

// File upload
export async function uploadFiles(files: File[]): Promise<FileAttachment[]> {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));

  const response = await api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

// Providers
export async function getProviders(): Promise<Provider[]> {
  const response = await api.get('/providers');
  return response.data;
}

// Settings
export interface SettingsResponse extends Settings {
  hasAnthropicKey: boolean;
  hasGeminiKey: boolean;
}

export async function getSettings(): Promise<SettingsResponse> {
  const response = await api.get('/settings');
  return response.data;
}

export async function saveSettings(settings: Partial<Settings>): Promise<void> {
  await api.put('/settings', settings);
}
