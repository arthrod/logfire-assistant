import { Brain, Check, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useChatStore } from '@/stores/chat-store';

interface ChatOptionsProps {
  disabled?: boolean;
}

export function ChatOptions({ disabled = false }: ChatOptionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { projectMemoryEnabled, setProjectMemoryEnabled } = useChatStore();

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

  const handleToggleProjectMemory = () => {
    setProjectMemoryEnabled(!projectMemoryEnabled);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded',
          'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
          'hover:bg-[var(--bg-hover)] transition-colors',
          disabled && 'opacity-50 cursor-not-allowed',
          // Show active state when project memory is enabled
          projectMemoryEnabled && 'text-[var(--accent-cyan)]'
        )}
        title="Chat options"
      >
        <Plus className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-45')} />
      </button>

      {isOpen && (
        <div
          className={cn(
            'absolute bottom-full left-0 mb-2 z-50',
            'min-w-[220px]',
            'rounded-lg border border-[var(--border-default)]',
            'bg-[var(--bg-secondary)] shadow-lg',
            'py-1'
          )}
        >
          {/* Project Memory Option */}
          <button
            onClick={handleToggleProjectMemory}
            className={cn(
              'w-full px-3 py-2 text-left',
              'flex items-center gap-3',
              'hover:bg-[var(--bg-hover)] transition-colors'
            )}
          >
            <Brain
              className={cn(
                'h-4 w-4 shrink-0',
                projectMemoryEnabled ? 'text-[var(--accent-cyan)]' : 'text-[var(--text-muted)]'
              )}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  Project Memory
                </span>
                {projectMemoryEnabled && (
                  <Check className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
                )}
              </div>
              <p className="text-2xs text-[var(--text-muted)] mt-0.5">
                Search across past conversations in this project
              </p>
            </div>
          </button>

          {/* Divider - for future options */}
          {/* <div className="my-1 border-t border-[var(--border-subtle)]" /> */}
        </div>
      )}
    </div>
  );
}
