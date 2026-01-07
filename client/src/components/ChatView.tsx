import { useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MessageInput } from './MessageInput';
import { FilePreview } from './FilePreview';
import type { Conversation, FileAttachment, Message } from '../types';

interface Props {
  conversation: Conversation | null;
  streamingContent: string;
  isLoading: boolean;
  error: string | null;
  pendingFiles: FileAttachment[];
  supportedFileTypes: string[];
  onSendMessage: (message: string) => void;
  onFileUpload: (files: File[]) => void;
  onRemoveFile: (fileId: string) => void;
}

export function ChatView({
  conversation,
  streamingContent,
  isLoading,
  error,
  pendingFiles,
  supportedFileTypes,
  onSendMessage,
  onFileUpload,
  onRemoveFile,
}: Props) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation?.messages, streamingContent]);

  if (!conversation) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50">
        <div className="text-center text-gray-500">
          <svg
            className="w-16 h-16 mx-auto mb-4 text-gray-300"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
          <p className="text-lg font-medium">Start a conversation</p>
          <p className="text-sm mt-1">Select a chat from the sidebar or create a new one</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-50">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 chat-scrollbar">
        {conversation.messages.length === 0 && !streamingContent && (
          <div className="text-center text-gray-500 mt-8">
            <p>No messages yet. Start the conversation!</p>
          </div>
        )}

        {conversation.messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {/* Streaming message */}
        {streamingContent && (
          <div className="flex justify-start mb-4">
            <div className="max-w-3xl bg-white rounded-lg shadow-sm px-4 py-3">
              <div className="text-xs text-gray-500 mb-1">Assistant</div>
              <div className="markdown-content prose prose-sm max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingContent}</ReactMarkdown>
              </div>
              <div className="flex items-center mt-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
              </div>
            </div>
          </div>
        )}

        {/* Loading indicator */}
        {isLoading && !streamingContent && (
          <div className="flex justify-start mb-4">
            <div className="bg-white rounded-lg shadow-sm px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div
                  className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                  style={{ animationDelay: '0.1s' }}
                ></div>
                <div
                  className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                  style={{ animationDelay: '0.2s' }}
                ></div>
              </div>
            </div>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="flex justify-center mb-4">
            <div className="bg-red-50 text-red-700 rounded-lg px-4 py-3 border border-red-200">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                {error}
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Pending files */}
      {pendingFiles.length > 0 && (
        <div className="px-4 pb-2">
          <FilePreview files={pendingFiles} onRemove={onRemoveFile} />
        </div>
      )}

      {/* Input */}
      <div className="border-t bg-white p-4">
        <MessageInput
          onSend={onSendMessage}
          onFileUpload={onFileUpload}
          disabled={isLoading}
          supportedFileTypes={supportedFileTypes}
        />
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-3xl rounded-lg px-4 py-3 ${
          isUser ? 'bg-blue-600 text-white' : 'bg-white shadow-sm'
        }`}
      >
        <div className={`text-xs mb-1 ${isUser ? 'text-blue-200' : 'text-gray-500'}`}>
          {isUser ? 'You' : 'Assistant'}
        </div>

        {/* Show attached files */}
        {message.files && message.files.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {message.files.map((file) => (
              <div
                key={file.id}
                className={`text-xs px-2 py-1 rounded ${
                  isUser ? 'bg-blue-500' : 'bg-gray-100'
                }`}
              >
                {file.name}
              </div>
            ))}
          </div>
        )}

        <div className={`markdown-content prose prose-sm max-w-none ${isUser ? 'prose-invert' : ''}`}>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
