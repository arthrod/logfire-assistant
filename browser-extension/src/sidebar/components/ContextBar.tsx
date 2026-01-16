import { FolderOpen } from 'lucide-react';
import { useContextStore } from '@/stores/context-store';

export function ContextBar() {
  const { context } = useContextStore();

  if (!context?.project && !context?.traceId) {
    return null;
  }

  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-xs">
      {context.project && (
        <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
          <FolderOpen className="h-3 w-3" />
          <span className="truncate">
            {context.organization}/{context.project}
          </span>
        </div>
      )}

      {context.traceId && (
        <div className="flex items-center gap-1.5">
          <span className="dot-indicator dot-cyan" />
          <span className="font-mono text-[11px] text-[var(--accent-cyan)]">
            {context.traceId.slice(0, 8)}...
          </span>
        </div>
      )}
    </div>
  );
}
