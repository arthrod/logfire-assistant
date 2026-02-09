import { History, Keyboard, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useShortcutsStore } from '@/stores/shortcuts-store';

// Detect Mac for shortcut display
const isMac = typeof navigator !== 'undefined' && navigator.platform.includes('Mac');
const modKey = isMac ? '⌘' : 'Ctrl+';

interface HeaderProps {
  onSettingsClick: () => void;
  onConversationsClick: () => void;
}

export function Header({ onSettingsClick, onConversationsClick }: HeaderProps) {
  const { openHelp } = useShortcutsStore();

  return (
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-secondary)] px-3">
      {/* Logo and name */}
      <div className="flex items-center gap-2">
        <img src="/icons/icon-32.png" alt="Pydra" className="h-6 w-6" />
        <span className="text-sm font-medium text-[var(--text-primary)]">Logfire</span>
        <span className="badge badge-purple">AI</span>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1">
        <button
          onClick={openHelp}
          className={cn(
            'flex h-7 items-center gap-1 px-1.5 rounded',
            'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
            'transition-colors'
          )}
          title={`Command palette / Keyboard shortcuts (${modKey}K)`}
        >
          <Keyboard className="h-4 w-4" />
          <kbd className="hidden sm:inline text-2xs px-1 py-0.5 rounded bg-[var(--bg-tertiary)] border border-[var(--border-default)] font-mono">
            {isMac ? '⌘K' : 'Ctrl+K'}
          </kbd>
        </button>
        <button
          onClick={onConversationsClick}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded',
            'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
            'transition-colors'
          )}
          title="Conversation history"
        >
          <History className="h-4 w-4" />
        </button>
        <button
          onClick={onSettingsClick}
          className={cn(
            'flex h-7 items-center gap-1 px-1.5 rounded',
            'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
            'transition-colors'
          )}
          title={`Settings (${modKey},)`}
        >
          <Settings className="h-4 w-4" />
          <kbd className="hidden sm:inline text-2xs px-1 py-0.5 rounded bg-[var(--bg-tertiary)] border border-[var(--border-default)] font-mono">
            {isMac ? '⌘,' : 'Ctrl+,'}
          </kbd>
        </button>
      </div>
    </header>
  );
}
