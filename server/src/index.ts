import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { mkdir } from 'fs/promises';
import { existsSync } from 'fs';

import {
  listConversations,
  getConversation,
  createConversation,
  deleteConversation,
  addMessage,
  saveConversation,
  updateConversationProvider,
} from './services/conversation.js';
import { getSettings, saveSettings, maskApiKey } from './services/settings.js';
import { getProvider, getAllProviders } from './providers/index.js';
import { processFile, getSupportedMimeTypes } from './utils/fileProcessor.js';
import type { FileAttachment, Settings } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Use DATA_DIR env var for Docker, otherwise use relative path
const DATA_BASE = process.env.DATA_DIR || join(process.cwd(), '..');
const UPLOADS_DIR = join(DATA_BASE, 'uploads');

// Ensure uploads directory exists
if (!existsSync(UPLOADS_DIR)) {
  await mkdir(UPLOADS_DIR, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (_req, file, cb) => {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (_req, file, cb) => {
    const supportedTypes = getSupportedMimeTypes();
    if (supportedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// ============ Conversations API ============

app.get('/api/conversations', async (_req, res) => {
  try {
    const conversations = await listConversations();
    res.json(conversations);
  } catch (error) {
    console.error('Error listing conversations:', error);
    res.status(500).json({ error: 'Failed to list conversations' });
  }
});

app.get('/api/conversations/:id', async (req, res) => {
  try {
    const conversation = await getConversation(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json(conversation);
  } catch (error) {
    console.error('Error getting conversation:', error);
    res.status(500).json({ error: 'Failed to get conversation' });
  }
});

app.post('/api/conversations', async (req, res) => {
  try {
    const { provider, model, title } = req.body;
    const conversation = await createConversation(
      provider || 'anthropic',
      model || 'claude-sonnet-4-20250514',
      title
    );
    res.json(conversation);
  } catch (error) {
    console.error('Error creating conversation:', error);
    res.status(500).json({ error: 'Failed to create conversation' });
  }
});

app.put('/api/conversations/:id', async (req, res) => {
  try {
    const { provider, model } = req.body;
    const success = await updateConversationProvider(req.params.id, provider, model);
    if (!success) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating conversation:', error);
    res.status(500).json({ error: 'Failed to update conversation' });
  }
});

app.delete('/api/conversations/:id', async (req, res) => {
  try {
    const success = await deleteConversation(req.params.id);
    if (!success) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting conversation:', error);
    res.status(500).json({ error: 'Failed to delete conversation' });
  }
});

// ============ Chat API with SSE Streaming ============

app.post('/api/chat', async (req, res) => {
  try {
    const { conversationId, message, provider: providerId, model, files } = req.body;

    // Get or create conversation
    let conversation = await getConversation(conversationId);
    if (!conversation) {
      conversation = await createConversation(providerId, model);
    }

    // Get the provider
    const provider = getProvider(providerId || conversation.provider);
    if (!provider) {
      return res.status(400).json({ error: 'Invalid provider' });
    }

    // Check if provider is configured
    if (!(await provider.isConfigured())) {
      return res.status(400).json({ error: `${provider.name} is not configured. Please add your API key in settings.` });
    }

    // Add user message to conversation
    const userMessage = await addMessage(conversationId, 'user', message, files);
    if (!userMessage) {
      return res.status(500).json({ error: 'Failed to add user message' });
    }

    // Set up SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Send the user message ID first
    res.write(`data: ${JSON.stringify({ type: 'user_message', message: userMessage })}\n\n`);

    // Get messages for context
    const updatedConversation = await getConversation(conversationId);
    if (!updatedConversation) {
      res.write(`data: ${JSON.stringify({ type: 'error', error: 'Conversation not found' })}\n\n`);
      return res.end();
    }

    // Stream the response
    let fullResponse = '';
    try {
      fullResponse = await provider.sendMessage(
        updatedConversation.messages,
        model || conversation.model,
        (chunk) => {
          res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
        }
      );

      // Save assistant message
      const assistantMessage = await addMessage(conversationId, 'assistant', fullResponse);

      res.write(`data: ${JSON.stringify({ type: 'done', message: assistantMessage })}\n\n`);
    } catch (error) {
      console.error('Error during chat:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.write(`data: ${JSON.stringify({ type: 'error', error: errorMessage })}\n\n`);
    }

    res.end();
  } catch (error) {
    console.error('Error in chat endpoint:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// ============ File Upload API ============

app.post('/api/upload', upload.array('files', 10), async (req, res) => {
  try {
    const uploadedFiles = req.files as Express.Multer.File[];
    if (!uploadedFiles || uploadedFiles.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const processedFiles: FileAttachment[] = [];

    for (const file of uploadedFiles) {
      const processed = await processFile(file.path, file.originalname, file.mimetype);

      processedFiles.push({
        id: uuidv4(),
        name: file.originalname,
        type: file.mimetype,
        size: file.size,
        path: file.path,
        ...processed,
      });
    }

    res.json(processedFiles);
  } catch (error) {
    console.error('Error uploading files:', error);
    res.status(500).json({ error: 'Failed to upload files' });
  }
});

// ============ Providers API ============

app.get('/api/providers', async (_req, res) => {
  try {
    const providers = await getAllProviders();
    res.json(providers);
  } catch (error) {
    console.error('Error getting providers:', error);
    res.status(500).json({ error: 'Failed to get providers' });
  }
});

// ============ Settings API ============

app.get('/api/settings', async (_req, res) => {
  try {
    const settings = await getSettings();

    // Mask API keys for security
    res.json({
      ...settings,
      anthropicApiKey: maskApiKey(settings.anthropicApiKey),
      geminiApiKey: maskApiKey(settings.geminiApiKey),
      hasAnthropicKey: !!settings.anthropicApiKey,
      hasGeminiKey: !!settings.geminiApiKey,
    });
  } catch (error) {
    console.error('Error getting settings:', error);
    res.status(500).json({ error: 'Failed to get settings' });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    const currentSettings = await getSettings();
    const updates: Partial<Settings> = {};

    // Only update fields that were actually provided
    if (req.body.anthropicApiKey !== undefined && !req.body.anthropicApiKey.includes('****')) {
      updates.anthropicApiKey = req.body.anthropicApiKey || undefined;
    }
    if (req.body.geminiApiKey !== undefined && !req.body.geminiApiKey.includes('****')) {
      updates.geminiApiKey = req.body.geminiApiKey || undefined;
    }
    if (req.body.ollamaBaseUrl !== undefined) {
      updates.ollamaBaseUrl = req.body.ollamaBaseUrl;
    }
    if (req.body.defaultProvider !== undefined) {
      updates.defaultProvider = req.body.defaultProvider;
    }
    if (req.body.defaultModel !== undefined) {
      updates.defaultModel = req.body.defaultModel;
    }

    const newSettings = { ...currentSettings, ...updates };
    await saveSettings(newSettings);

    res.json({ success: true });
  } catch (error) {
    console.error('Error saving settings:', error);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

// ============ Static File Serving (Production) ============

if (IS_PRODUCTION) {
  const clientBuildPath = join(__dirname, '..', '..', 'client', 'dist');

  // Serve static files from the React app
  app.use(express.static(clientBuildPath));

  // Handle React routing - return index.html for non-API routes
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(join(clientBuildPath, 'index.html'));
    }
  });
}

// ============ Start Server ============

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Mode: ${IS_PRODUCTION ? 'production' : 'development'}`);
  console.log('');
  if (IS_PRODUCTION) {
    console.log('Serving frontend from /client/dist');
  }
  console.log('Available API endpoints:');
  console.log('  GET  /api/conversations     - List all conversations');
  console.log('  GET  /api/conversations/:id - Get a conversation');
  console.log('  POST /api/conversations     - Create a conversation');
  console.log('  DELETE /api/conversations/:id - Delete a conversation');
  console.log('  POST /api/chat              - Send a chat message (SSE streaming)');
  console.log('  POST /api/upload            - Upload files');
  console.log('  GET  /api/providers         - List available providers');
  console.log('  GET  /api/settings          - Get settings');
  console.log('  PUT  /api/settings          - Update settings');
});
