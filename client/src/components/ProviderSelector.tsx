import { useState, useRef, useEffect } from 'react';
import type { Provider } from '../types';

interface Props {
  providers: Provider[];
  selectedProvider: string;
  selectedModel: string;
  onChange: (providerId: string, modelId: string) => void;
}

export function ProviderSelector({
  providers,
  selectedProvider,
  selectedModel,
  onChange,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentProvider = providers.find((p) => p.id === selectedProvider);
  const currentModel = currentProvider?.models.find((m) => m.id === selectedModel);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (providerId: string, modelId: string) => {
    onChange(providerId, modelId);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
      >
        <ProviderIcon providerId={selectedProvider} />
        <span className="font-medium">
          {currentProvider?.name || selectedProvider}
        </span>
        <span className="text-gray-500">|</span>
        <span className="text-gray-600">{currentModel?.name || selectedModel}</span>
        {!currentProvider?.configured && (
          <span className="text-xs text-orange-600 bg-orange-100 px-1.5 py-0.5 rounded">
            Not configured
          </span>
        )}
        <svg
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-y-auto">
          {providers.map((provider) => (
            <div key={provider.id} className="p-2">
              <div className="flex items-center gap-2 px-2 py-1 text-sm font-medium text-gray-700">
                <ProviderIcon providerId={provider.id} />
                {provider.name}
                {!provider.configured && (
                  <span className="text-xs text-orange-600 bg-orange-100 px-1.5 py-0.5 rounded ml-auto">
                    Not configured
                  </span>
                )}
                {provider.supportsFiles && (
                  <span className="text-xs text-green-600 bg-green-100 px-1.5 py-0.5 rounded">
                    Files
                  </span>
                )}
              </div>
              <div className="mt-1 space-y-1">
                {provider.models.length > 0 ? (
                  provider.models.map((model) => (
                    <button
                      key={model.id}
                      onClick={() => handleSelect(provider.id, model.id)}
                      className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${
                        provider.id === selectedProvider && model.id === selectedModel
                          ? 'bg-blue-100 text-blue-700'
                          : 'hover:bg-gray-100'
                      }`}
                    >
                      {model.name}
                      {model.supportsVision && (
                        <span className="ml-2 text-xs text-purple-600">Vision</span>
                      )}
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-2 text-sm text-gray-500 italic">
                    {provider.id === 'ollama' ? 'No models found - is Ollama running?' : 'No models available'}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProviderIcon({ providerId }: { providerId: string }) {
  switch (providerId) {
    case 'anthropic':
      return (
        <div className="w-5 h-5 rounded bg-orange-100 flex items-center justify-center text-orange-600 text-xs font-bold">
          A
        </div>
      );
    case 'gemini':
      return (
        <div className="w-5 h-5 rounded bg-blue-100 flex items-center justify-center text-blue-600 text-xs font-bold">
          G
        </div>
      );
    case 'ollama':
      return (
        <div className="w-5 h-5 rounded bg-gray-100 flex items-center justify-center text-gray-600 text-xs font-bold">
          O
        </div>
      );
    default:
      return (
        <div className="w-5 h-5 rounded bg-gray-100 flex items-center justify-center text-gray-600 text-xs font-bold">
          ?
        </div>
      );
  }
}
