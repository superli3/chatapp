import type { Conversation } from '../types';

interface Props {
  conversations: Conversation[];
  currentId?: string;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ConversationList({ conversations, currentId, onSelect, onDelete }: Props) {
  if (conversations.length === 0) {
    return (
      <div className="p-4 text-gray-400 text-sm text-center">
        No conversations yet. Start a new chat!
      </div>
    );
  }

  return (
    <div className="py-2">
      {conversations.map((convo) => (
        <div
          key={convo.id}
          className={`group flex items-center px-3 py-2 mx-2 rounded-lg cursor-pointer transition-colors ${
            convo.id === currentId
              ? 'bg-gray-700'
              : 'hover:bg-gray-800'
          }`}
          onClick={() => onSelect(convo.id)}
        >
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{convo.title}</div>
            <div className="text-xs text-gray-400 truncate">
              {new Date(convo.updatedAt).toLocaleDateString()}
            </div>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(convo.id);
            }}
            className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-600 rounded transition-opacity"
            title="Delete conversation"
          >
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
