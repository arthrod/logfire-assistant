import { Keyboard, X } from 'lucide-react';
import { formatShortcut } from '@/hooks/use-keyboard-shortcuts';
import { cn } from '@/lib/utils';
import {
  CATEGORY_NAMES,
  getShortcutsByCategory,
  useShortcutsStore,
} from '@/stores/shortcuts-store';

export function ShortcutsHelpModal() {
  const { isHelpOpen, closeHelp } = useShortcutsStore();

  if (!isHelpOpen) return null;

  const shortcutsByCategory = getShortcutsByCategory();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={closeHelp}
      data-modal-open
    >
      <div
        className="w-full max-w-md rounded-lg bg-[var(--bg-primary)] shadow-xl mx-4 max-h-[80vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-default)]">
          <div className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-[var(--accent-cyan)]" />
            <h2 className="font-semibold text-[var(--text-primary)]">Keyboard Shortcuts</h2>
          </div>
          <button
            onClick={closeHelp}
            className="p-1.5 rounded text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {Object.entries(shortcutsByCategory).map(([category, shortcuts]) => (
            <div key={category}>
              <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)] mb-2">
                {CATEGORY_NAMES[category] || category}
              </h3>
              <div className="space-y-1">
                {shortcuts.map((shortcut) => (
                  <div
                    key={shortcut.id}
                    className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-[var(--bg-hover)]"
                  >
                    <span className="text-sm text-[var(--text-secondary)]">
                      {shortcut.description}
                    </span>
                    <kbd
                      className={cn(
                        'ml-2 px-2 py-0.5 rounded text-xs font-mono',
                        'bg-[var(--bg-secondary)] border border-[var(--border-default)]',
                        'text-[var(--text-primary)]'
                      )}
                    >
                      {formatShortcut(shortcut)}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[var(--border-default)] text-center">
          <p className="text-xs text-[var(--text-muted)]">
            Press{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-mono text-xs">
              Esc
            </kbd>{' '}
            to close
          </p>
        </div>
      </div>
    </div>
  );
}
