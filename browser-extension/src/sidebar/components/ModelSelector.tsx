import { ChevronDown, Cpu } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getAvailableModels, getDefaultModel, type ModelConfig } from '@/config/models';
import { cn } from '@/lib/utils';
import { useModelStore } from '@/stores/model-store';

interface ModelSelectorProps {
  hasOpenai: boolean;
  hasOpenrouter: boolean;
  hasGateway?: boolean;
  disabled?: boolean;
}

export function ModelSelector({
  hasOpenai,
  hasOpenrouter,
  hasGateway = false,
  disabled = false,
}: ModelSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { selectedModel, setSelectedModel } = useModelStore();

  // Get available models based on configured providers
  const availableModels = getAvailableModels(hasOpenai, hasOpenrouter, hasGateway);
  const defaultModel = getDefaultModel(hasOpenai, hasOpenrouter, hasGateway);

  // Determine current model (selected or default)
  const currentModel = selectedModel || defaultModel;

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // If no models available, show disabled state
  if (availableModels.length === 0) {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1 text-xs text-[var(--text-muted)]">
        <Cpu className="h-3 w-3" />
        <span>No API key</span>
      </div>
    );
  }

  const handleSelect = (model: ModelConfig) => {
    setSelectedModel(model);
    setIsOpen(false);
  };

  // Group models by provider for display
  const openaiModels = availableModels.filter((m) => m.provider === 'openai');
  const openrouterModels = availableModels.filter((m) => m.provider === 'openrouter');
  const gatewayModels = availableModels.filter((m) => m.provider === 'pydantic_ai_gateway');

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          'flex items-center gap-1.5 px-2 py-1 rounded text-xs',
          'hover:bg-[var(--bg-hover)] transition-colors',
          'text-[var(--text-secondary)]',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <Cpu className="h-3 w-3" />
        <span className="max-w-[120px] truncate">{currentModel?.name || 'Select model'}</span>
        <ChevronDown className={cn('h-3 w-3 transition-transform', isOpen && 'rotate-180')} />
      </button>

      {isOpen && (
        <div
          className={cn(
            'absolute bottom-full left-0 mb-1 z-50',
            'min-w-[200px] max-h-[300px] overflow-y-auto',
            'rounded-lg border border-[var(--border-default)]',
            'bg-[var(--bg-secondary)] shadow-lg'
          )}
        >
          {/* OpenAI Models */}
          {openaiModels.length > 0 && (
            <>
              <div className="px-3 py-1.5 text-2xs font-medium text-[var(--text-muted)] uppercase tracking-wide bg-[var(--bg-tertiary)]">
                OpenAI
              </div>
              {openaiModels.map((model) => (
                <button
                  key={model.id}
                  onClick={() => handleSelect(model)}
                  className={cn(
                    'w-full px-3 py-2 text-left text-xs',
                    'hover:bg-[var(--bg-hover)] transition-colors',
                    currentModel?.id === model.id
                      ? 'text-[var(--accent-cyan)] bg-[var(--accent-cyan)]/10'
                      : 'text-[var(--text-primary)]'
                  )}
                >
                  {model.name}
                </button>
              ))}
            </>
          )}

          {/* OpenRouter Models */}
          {openrouterModels.length > 0 && (
            <>
              <div className="px-3 py-1.5 text-2xs font-medium text-[var(--text-muted)] uppercase tracking-wide bg-[var(--bg-tertiary)]">
                OpenRouter
              </div>
              {openrouterModels.map((model) => (
                <button
                  key={model.id}
                  onClick={() => handleSelect(model)}
                  className={cn(
                    'w-full px-3 py-2 text-left text-xs',
                    'hover:bg-[var(--bg-hover)] transition-colors',
                    currentModel?.id === model.id
                      ? 'text-[var(--accent-cyan)] bg-[var(--accent-cyan)]/10'
                      : 'text-[var(--text-primary)]'
                  )}
                >
                  {model.name}
                </button>
              ))}
            </>
          )}

          {/* Pydantic AI Gateway Models */}
          {gatewayModels.length > 0 && (
            <>
              <div className="px-3 py-1.5 text-2xs font-medium text-[var(--text-muted)] uppercase tracking-wide bg-[var(--bg-tertiary)]">
                Pydantic AI Gateway
              </div>
              {gatewayModels.map((model) => (
                <button
                  key={model.id}
                  onClick={() => handleSelect(model)}
                  className={cn(
                    'w-full px-3 py-2 text-left text-xs',
                    'hover:bg-[var(--bg-hover)] transition-colors',
                    currentModel?.id === model.id
                      ? 'text-[var(--accent-cyan)] bg-[var(--accent-cyan)]/10'
                      : 'text-[var(--text-primary)]'
                  )}
                >
                  {model.name}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
