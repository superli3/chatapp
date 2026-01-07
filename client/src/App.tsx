import { useState, useEffect, useCallback } from 'react';
import { ConversationList } from './components/ConversationList';
import { ChatView } from './components/ChatView';
import { SettingsModal } from './components/SettingsModal';
import { ProviderSelector } from './components/ProviderSelector';
import type { Conversation, Provider, Message, FileAttachment } from './types';
import {
  listConversations,
  getConversation,
  createConversation,
  deleteConversation,
  updateConversation,
  sendChatMessage,
  uploadFiles,
  getProviders,
} from './services/api';

function App() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>('anthropic');
  const [selectedModel, setSelectedModel] = useState<string>('claude-sonnet-4-20250514');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState<string>('');
  const [pendingFiles, setPendingFiles] = useState<FileAttachment[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Load initial data
  useEffect(() => {
    loadConversations();
    loadProviders();
  }, []);

  const loadConversations = async () => {
    try {
      const convos = await listConversations();
      setConversations(convos);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  };

  const loadProviders = async () => {
    try {
      const provs = await getProviders();
      setProviders(provs);
    } catch (err) {
      console.error('Failed to load providers:', err);
    }
  };

  const handleSelectConversation = async (id: string) => {
    try {
      const convo = await getConversation(id);
      setCurrentConversation(convo);
      setSelectedProvider(convo.provider);
      setSelectedModel(convo.model);
      setError(null);
    } catch (err) {
      console.error('Failed to load conversation:', err);
    }
  };

  const handleNewConversation = async () => {
    try {
      const convo = await createConversation(selectedProvider, selectedModel);
      setConversations((prev) => [convo, ...prev]);
      setCurrentConversation(convo);
      setError(null);
    } catch (err) {
      console.error('Failed to create conversation:', err);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (currentConversation?.id === id) {
        setCurrentConversation(null);
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  };

  const handleProviderChange = async (providerId: string, modelId: string) => {
    setSelectedProvider(providerId);
    setSelectedModel(modelId);

    if (currentConversation) {
      try {
        await updateConversation(currentConversation.id, providerId, modelId);
        setCurrentConversation((prev) =>
          prev ? { ...prev, provider: providerId, model: modelId } : null
        );
      } catch (err) {
        console.error('Failed to update conversation:', err);
      }
    }
  };

  const handleSendMessage = useCallback(
    async (message: string) => {
      if (!message.trim() && pendingFiles.length === 0) return;
      setError(null);

      // Create conversation if needed
      let convoId = currentConversation?.id;
      if (!convoId) {
        try {
          const convo = await createConversation(selectedProvider, selectedModel);
          setConversations((prev) => [convo, ...prev]);
          setCurrentConversation(convo);
          convoId = convo.id;
        } catch (err) {
          console.error('Failed to create conversation:', err);
          setError('Failed to create conversation');
          return;
        }
      }

      setIsLoading(true);
      setStreamingContent('');

      const filesToSend = pendingFiles.length > 0 ? pendingFiles : undefined;
      setPendingFiles([]);

      sendChatMessage(convoId, message, selectedProvider, selectedModel, filesToSend, {
        onUserMessage: (userMsg) => {
          setCurrentConversation((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              messages: [...prev.messages, userMsg as Message],
              title:
                prev.title === 'New Conversation'
                  ? message.slice(0, 50) + (message.length > 50 ? '...' : '')
                  : prev.title,
            };
          });
          // Update conversation list title
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convoId && c.title === 'New Conversation'
                ? { ...c, title: message.slice(0, 50) + (message.length > 50 ? '...' : '') }
                : c
            )
          );
        },
        onChunk: (chunk) => {
          setStreamingContent((prev) => prev + chunk);
        },
        onDone: (assistantMsg) => {
          setCurrentConversation((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              messages: [...prev.messages, assistantMsg as Message],
            };
          });
          setStreamingContent('');
          setIsLoading(false);
        },
        onError: (err) => {
          setError(err);
          setStreamingContent('');
          setIsLoading(false);
        },
      });
    },
    [currentConversation, selectedProvider, selectedModel, pendingFiles]
  );

  const handleFileUpload = async (files: File[]) => {
    try {
      const uploaded = await uploadFiles(files);
      setPendingFiles((prev) => [...prev, ...uploaded]);
    } catch (err) {
      console.error('Failed to upload files:', err);
      setError('Failed to upload files');
    }
  };

  const handleRemoveFile = (fileId: string) => {
    setPendingFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const currentProvider = providers.find((p) => p.id === selectedProvider);

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <div className="w-64 bg-gray-900 text-white flex flex-col">
        <div className="p-4 border-b border-gray-700">
          <h1 className="text-xl font-bold">Chat App</h1>
        </div>
        <div className="p-2">
          <button
            onClick={handleNewConversation}
            className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
          >
            + New Chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <ConversationList
            conversations={conversations}
            currentId={currentConversation?.id}
            onSelect={handleSelectConversation}
            onDelete={handleDeleteConversation}
          />
        </div>
        <div className="p-2 border-t border-gray-700">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="w-full py-2 px-4 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            Settings
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
          <div className="text-lg font-medium text-gray-700">
            {currentConversation?.title || 'Select or start a conversation'}
          </div>
          <ProviderSelector
            providers={providers}
            selectedProvider={selectedProvider}
            selectedModel={selectedModel}
            onChange={handleProviderChange}
          />
        </div>

        {/* Chat area */}
        <ChatView
          conversation={currentConversation}
          streamingContent={streamingContent}
          isLoading={isLoading}
          error={error}
          pendingFiles={pendingFiles}
          supportedFileTypes={currentProvider?.supportedFileTypes || []}
          onSendMessage={handleSendMessage}
          onFileUpload={handleFileUpload}
          onRemoveFile={handleRemoveFile}
        />
      </div>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => {
          setIsSettingsOpen(false);
          loadProviders(); // Refresh providers after settings change
        }}
      />
    </div>
  );
}

export default App;
