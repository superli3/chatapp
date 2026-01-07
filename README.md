# Chat App

A self-hosted, multi-provider chat application with file upload support. Run locally on your Mac or Linux machine, or deploy with Docker.

## Features

- **Multiple LLM Providers**: Switch between Anthropic (Claude), Google Gemini, and Ollama (local models)
- **File Uploads**: Support for images, PDFs, documents, and spreadsheets
- **Persistent Chat History**: Conversations saved as JSON files for easy backup and inspection
- **Streaming Responses**: Real-time streaming via Server-Sent Events
- **Modern UI**: Clean, responsive interface built with React and Tailwind CSS
- **Docker Support**: Easy deployment with Docker and Docker Compose
- **No Database Required**: Simple file-based storage

## Supported File Types

| File Type | Anthropic | Gemini | Ollama |
|-----------|-----------|--------|--------|
| Images (JPEG, PNG, GIF, WebP) | ✓ | ✓ | ✓* |
| PDF | ✓ | ✓ | Text extraction |
| Word Documents (.docx) | Text extraction | Text extraction | Text extraction |
| Spreadsheets (.xlsx, .csv) | Text extraction | Text extraction | Text extraction |

*Ollama image support depends on the model (e.g., LLaVA, BakLLaVA)

## Prerequisites

- **Node.js** 18+ (for local development)
- **Docker** (for containerized deployment)
- API keys for cloud providers (optional):
  - [Anthropic API Key](https://console.anthropic.com/account/keys)
  - [Google Gemini API Key](https://aistudio.google.com/app/apikey)
- **Ollama** (optional, for local models): [Install Ollama](https://ollama.ai)

## Quick Start

### Option 1: Local Development

```bash
# Clone the repository
git clone <repository-url>
cd chatapp

# Install all dependencies
npm run install:all

# Start the development server
npm run dev
```

Open **http://localhost:5173** in your browser.

### Option 2: Docker (Recommended for Production)

```bash
# Build and start with Docker Compose
docker compose up -d

# View logs
docker compose logs -f
```

Open **http://localhost:3000** in your browser.

## Configuration

### API Keys

You can configure API keys in two ways:

#### 1. Through the Web UI
Click the **Settings** gear icon in the sidebar to add your API keys.

#### 2. Environment Variables

```bash
# For local development, create a .env file or export:
export ANTHROPIC_API_KEY=sk-ant-xxx
export GEMINI_API_KEY=AIza-xxx
export OLLAMA_BASE_URL=http://localhost:11434
```

For Docker, edit `docker-compose.yml`:

```yaml
environment:
  - ANTHROPIC_API_KEY=sk-ant-xxx
  - GEMINI_API_KEY=AIza-xxx
```

### Using Ollama

1. Install and start Ollama: https://ollama.ai
2. Pull a model: `ollama pull llama3.2`
3. The app will automatically detect available models

When running in Docker, Ollama on your host machine is accessible via `host.docker.internal:11434` (pre-configured).

## Project Structure

```
chatapp/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # UI components
│   │   ├── services/       # API client
│   │   └── types/          # TypeScript types
│   └── package.json
├── server/                 # Node.js backend
│   ├── src/
│   │   ├── providers/      # LLM provider implementations
│   │   ├── services/       # Business logic
│   │   └── utils/          # File processing
│   └── package.json
├── data/                   # Chat history (JSON files)
│   └── conversations/
├── uploads/                # Temporary file uploads
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## Chat History

Conversations are stored as JSON files in `data/conversations/`. Each file contains:

```json
{
  "id": "uuid",
  "title": "Conversation title",
  "provider": "anthropic",
  "model": "claude-sonnet-4-20250514",
  "messages": [
    {
      "id": "uuid",
      "role": "user",
      "content": "Hello!",
      "timestamp": "2024-01-01T00:00:00.000Z"
    }
  ],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/conversations` | List all conversations |
| GET | `/api/conversations/:id` | Get a single conversation |
| POST | `/api/conversations` | Create a new conversation |
| DELETE | `/api/conversations/:id` | Delete a conversation |
| POST | `/api/chat` | Send message (SSE streaming) |
| POST | `/api/upload` | Upload files |
| GET | `/api/providers` | List available providers |
| GET | `/api/settings` | Get current settings |
| PUT | `/api/settings` | Update settings |

## Development

### Scripts

```bash
# Install all dependencies
npm run install:all

# Start development servers (client + server)
npm run dev

# Start only the server
npm run dev:server

# Start only the client
npm run dev:client

# Build for production
npm run build
```

### Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS
- **Backend**: Node.js, Express, TypeScript
- **File Processing**: pdf-parse, mammoth, xlsx
- **LLM SDKs**: @anthropic-ai/sdk, @google/generative-ai, ollama

## Docker Commands

```bash
# Build the image
docker build -t chatapp:latest .

# Run with Docker Compose
docker compose up -d

# Stop containers
docker compose down

# View logs
docker compose logs -f chatapp

# Rebuild after changes
docker compose up -d --build

# Remove volumes (deletes chat history!)
docker compose down -v
```

### Docker Volumes

| Volume | Path in Container | Description |
|--------|-------------------|-------------|
| `chatapp-data` | `/app/data` | Chat history and settings |
| `chatapp-uploads` | `/app/uploads` | Uploaded files |

To backup your data:

```bash
docker cp chatapp:/app/data ./backup-data
```

## Troubleshooting

### "Provider not configured" error
Add your API key in Settings or via environment variables.

### Ollama not showing models
1. Ensure Ollama is running: `ollama serve`
2. Check the Ollama URL in Settings (default: `http://localhost:11434`)
3. For Docker, use `http://host.docker.internal:11434`

### File upload fails
- Check file size (max 50MB)
- Ensure the file type is supported
- Check server logs for detailed errors

### Docker build fails
Ensure you have sufficient disk space and memory. The build requires ~2GB.

## License

MIT
