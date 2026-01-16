import { Layers, Search, X } from 'lucide-react';
import type { SpanContext } from '@/types';

interface SpanContextBannerProps {
  spanContexts: SpanContext[];
  onRemove: (spanId: string) => void;
  onClearAll: () => void;
}

export function SpanContextBanner({ spanContexts, onRemove, onClearAll }: SpanContextBannerProps) {
  if (spanContexts.length === 0) {
    return null;
  }

  const isSingle = spanContexts.length === 1;

  return (
    <div className="mx-3 mt-3 rounded-lg border border-[var(--accent-cyan)]/30 bg-[var(--accent-cyan)]/5 p-3">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {isSingle ? (
            <Search className="h-4 w-4 text-[var(--accent-cyan)]" />
          ) : (
            <Layers className="h-4 w-4 text-[var(--accent-cyan)]" />
          )}
          <span className="text-xs font-medium text-[var(--accent-cyan)]">
            {isSingle ? 'Analyzing span' : `Comparing ${spanContexts.length} spans`}
          </span>
        </div>
        <button
          onClick={onClearAll}
          className="text-[10px] text-[var(--text-muted)] hover:text-[var(--accent-cyan)] transition-colors"
        >
          Clear all
        </button>
      </div>

      {/* Span list */}
      <div className="space-y-1.5">
        {spanContexts.map((span) => (
          <div
            key={span.spanId}
            className="flex items-center gap-2 rounded bg-[var(--bg-secondary)]/50 px-2 py-1.5 group"
          >
            <div className="flex-1 min-w-0">
              <div className="truncate text-xs text-[var(--text-primary)]">
                {span.spanName || 'Unknown span'}
              </div>
              <div className="flex gap-2 text-[10px] font-mono text-[var(--text-muted)]">
                <span title={span.spanId}>{span.spanId.slice(0, 8)}...</span>
                {span.otelScopeName && (
                  <span className="truncate max-w-[120px]" title={span.otelScopeName}>
                    {span.otelScopeName}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => onRemove(span.spanId)}
              className="shrink-0 p-0.5 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:text-[var(--text-primary)] transition-all"
              title="Remove from selection"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
