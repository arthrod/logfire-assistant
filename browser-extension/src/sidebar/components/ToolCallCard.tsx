import {
  AlertCircle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import { cn, formatJson, parseArgs, truncate } from '@/lib/utils';
import type { ToolCall } from '@/types';

interface ToolCallCardProps {
  toolCall: ToolCall;
}

export function ToolCallCard({ toolCall }: ToolCallCardProps) {
  const [expanded, setExpanded] = useState(false);

  const statusConfig = {
    pending: {
      icon: <Clock className="h-3 w-3" />,
      color: 'text-[var(--text-muted)]',
      badge: 'badge-purple',
    },
    running: {
      icon: <Loader2 className="h-3 w-3 animate-spin" />,
      color: 'text-[var(--accent-cyan)]',
      badge: 'badge-cyan',
    },
    completed: {
      icon: <CheckCircle className="h-3 w-3" />,
      color: 'text-[var(--accent-green)]',
      badge: 'badge-green',
    },
    error: {
      icon: <AlertCircle className="h-3 w-3" />,
      color: 'text-[var(--accent-red)]',
      badge: 'badge-red',
    },
  };

  const config = statusConfig[toolCall.status];
  // Parse args in case they come as a JSON string
  const parsedArgs = parseArgs(toolCall.args);
  const hasDetails = Object.keys(parsedArgs).length > 0 || toolCall.result !== undefined;

  return (
    <div
      className={cn(
        'tool-card',
        toolCall.status === 'running' && 'running',
        toolCall.status === 'completed' && 'completed',
        toolCall.status === 'error' && 'error'
      )}
    >
      {/* Header */}
      <button
        onClick={() => hasDetails && setExpanded(!expanded)}
        disabled={!hasDetails}
        className={cn(
          'flex w-full items-center gap-2 px-3 py-2',
          hasDetails && 'cursor-pointer hover:bg-[var(--bg-hover)]'
        )}
      >
        <Wrench className="h-3 w-3 text-[var(--text-muted)]" />
        <span className="flex-1 truncate text-left text-xs font-medium text-[var(--text-primary)]">
          {toolCall.name}
        </span>
        <span className={cn('flex items-center gap-1', config.color)}>{config.icon}</span>
        {hasDetails &&
          (expanded ? (
            <ChevronUp className="h-3 w-3 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
          ))}
      </button>

      {/* Expanded content */}
      {expanded && hasDetails && (
        <div className="border-t border-[var(--border-subtle)] px-3 py-2">
          {/* Arguments */}
          {Object.keys(parsedArgs).length > 0 && (
            <div className="mb-3">
              <div className="mb-1.5 text-2xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Arguments
              </div>
              <pre className="overflow-x-auto rounded bg-[var(--bg-tertiary)] p-2 text-2xs text-[var(--text-secondary)]">
                {formatJson(parsedArgs)}
              </pre>
            </div>
          )}

          {/* Result */}
          {toolCall.result !== undefined && (
            <div>
              <div className="mb-1.5 text-2xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Result
              </div>
              <pre
                className={cn(
                  'max-h-40 overflow-auto rounded bg-[var(--bg-tertiary)] p-2 text-2xs',
                  toolCall.status === 'error'
                    ? 'text-[var(--accent-red)]'
                    : 'text-[var(--text-secondary)]'
                )}
              >
                {typeof toolCall.result === 'string'
                  ? truncate(toolCall.result, 500)
                  : formatJson(toolCall.result)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
