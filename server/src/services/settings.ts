import { readFile, writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import type { Settings } from '../types.js';

const DATA_BASE = process.env.DATA_DIR || join(process.cwd(), '..');
const SETTINGS_PATH = join(DATA_BASE, 'data', 'settings.json');

const defaultSettings: Settings = {
  ollamaBaseUrl: 'http://localhost:11434',
  defaultProvider: 'anthropic',
  defaultModel: 'claude-sonnet-4-20250514',
};

export async function getSettings(): Promise<Settings> {
  if (!existsSync(SETTINGS_PATH)) {
    return { ...defaultSettings };
  }

  try {
    const content = await readFile(SETTINGS_PATH, 'utf-8');
    const saved = JSON.parse(content);
    return { ...defaultSettings, ...saved };
  } catch (error) {
    console.error('Error reading settings:', error);
    return { ...defaultSettings };
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const dir = dirname(SETTINGS_PATH);
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }

  await writeFile(SETTINGS_PATH, JSON.stringify(settings, null, 2));
}

export async function getApiKey(provider: string): Promise<string | undefined> {
  const settings = await getSettings();

  // Check environment variables first
  switch (provider) {
    case 'anthropic':
      return process.env.ANTHROPIC_API_KEY || settings.anthropicApiKey;
    case 'gemini':
      return process.env.GEMINI_API_KEY || settings.geminiApiKey;
    default:
      return undefined;
  }
}

export async function getOllamaBaseUrl(): Promise<string> {
  const settings = await getSettings();
  return process.env.OLLAMA_BASE_URL || settings.ollamaBaseUrl || 'http://localhost:11434';
}

export function maskApiKey(key: string | undefined): string {
  if (!key) return '';
  if (key.length <= 8) return '****';
  return key.slice(0, 4) + '****' + key.slice(-4);
}
