import { readFile, writeFile, readdir, unlink, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import type { Conversation, Message } from '../types.js';

const DATA_BASE = process.env.DATA_DIR || join(process.cwd(), '..');
const DATA_DIR = join(DATA_BASE, 'data', 'conversations');

async function ensureDataDir(): Promise<void> {
  if (!existsSync(DATA_DIR)) {
    await mkdir(DATA_DIR, { recursive: true });
  }
}

export async function listConversations(): Promise<Conversation[]> {
  await ensureDataDir();

  const files = await readdir(DATA_DIR);
  const conversations: Conversation[] = [];

  for (const file of files) {
    if (file.endsWith('.json')) {
      try {
        const content = await readFile(join(DATA_DIR, file), 'utf-8');
        conversations.push(JSON.parse(content));
      } catch (error) {
        console.error(`Error reading conversation ${file}:`, error);
      }
    }
  }

  return conversations.sort((a, b) =>
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getConversation(id: string): Promise<Conversation | null> {
  await ensureDataDir();

  const filePath = join(DATA_DIR, `${id}.json`);

  if (!existsSync(filePath)) {
    return null;
  }

  const content = await readFile(filePath, 'utf-8');
  return JSON.parse(content);
}

export async function createConversation(
  provider: string,
  model: string,
  title?: string
): Promise<Conversation> {
  await ensureDataDir();

  const conversation: Conversation = {
    id: uuidv4(),
    title: title || 'New Conversation',
    provider,
    model,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await saveConversation(conversation);
  return conversation;
}

export async function saveConversation(conversation: Conversation): Promise<void> {
  await ensureDataDir();

  conversation.updatedAt = new Date().toISOString();
  const filePath = join(DATA_DIR, `${conversation.id}.json`);
  await writeFile(filePath, JSON.stringify(conversation, null, 2));
}

export async function deleteConversation(id: string): Promise<boolean> {
  await ensureDataDir();

  const filePath = join(DATA_DIR, `${id}.json`);

  if (!existsSync(filePath)) {
    return false;
  }

  await unlink(filePath);
  return true;
}

export async function addMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  files?: Message['files']
): Promise<Message | null> {
  const conversation = await getConversation(conversationId);

  if (!conversation) {
    return null;
  }

  const message: Message = {
    id: uuidv4(),
    role,
    content,
    timestamp: new Date().toISOString(),
    files,
  };

  conversation.messages.push(message);

  // Update title from first user message if it's still default
  if (conversation.title === 'New Conversation' && role === 'user') {
    conversation.title = content.slice(0, 50) + (content.length > 50 ? '...' : '');
  }

  await saveConversation(conversation);
  return message;
}

export async function updateConversationProvider(
  conversationId: string,
  provider: string,
  model: string
): Promise<boolean> {
  const conversation = await getConversation(conversationId);

  if (!conversation) {
    return false;
  }

  conversation.provider = provider;
  conversation.model = model;
  await saveConversation(conversation);
  return true;
}
