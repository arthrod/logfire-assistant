import {
  BarChart3,
  Check,
  CheckCircle2,
  Code,
  Copy,
  Database,
  Eye,
  ListTodo,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { ToolCall } from '@/types';
import { ChartRenderer } from './ChartRenderer';
import { MarkdownContent } from './MarkdownContent';

// Tools that should be displayed inline instead of as cards
export const INLINE_TOOLS = [
  'execute_sql',
  'query_logfire_data', // backwards compat for old conversations
  'generate_chart',
  'write_todos',
  'read_todos',
];

// Minimum time to show the running indicator (prevents flashing for fast tools)
const MIN_RUNNING_DURATION_MS = 500;

interface InlineToolDisplayProps {
  toolCall: ToolCall;
}

export function InlineToolDisplay({ toolCall }: InlineToolDisplayProps) {
  const actuallyRunning = toolCall.status === 'running' || toolCall.status === 'pending';
  const isCompleted = toolCall.status === 'completed';
  const isError = toolCall.status === 'error';

  // Track when we first rendered to ensure minimum display duration
  const mountTimeRef = useRef<number>(Date.now());
  const [showRunning, setShowRunning] = useState(actuallyRunning);

  useEffect(() => {
    if (actuallyRunning) {
      setShowRunning(true);
    } else if (showRunning) {
      // Tool finished - keep showing for minimum duration
      const elapsed = Date.now() - mountTimeRef.current;
      const remaining = MIN_RUNNING_DURATION_MS - elapsed;

      if (remaining > 0) {
        const timeout = setTimeout(() => setShowRunning(false), remaining);
        return () => clearTimeout(timeout);
      } else {
        setShowRunning(false);
      }
    }
  }, [actuallyRunning, showRunning]);

  const isRunning = showRunning && !isError;

  // Tool-specific configuration
  const toolConfig = {
    execute_sql: {
      icon: Database,
      runningText: 'Executing SQL...',
      completedText: null, // Shows SQL result instead
      color: 'text-[var(--accent-cyan)]',
      bgColor: 'bg-[var(--accent-cyan)]',
    },
    query_logfire_data: {
      // backwards compat for old conversations
      icon: Database,
      runningText: 'Querying Logfire...',
      completedText: null,
      color: 'text-[var(--accent-cyan)]',
      bgColor: 'bg-[var(--accent-cyan)]',
    },
    generate_chart: {
      icon: BarChart3,
      runningText: 'Generating chart...',
      completedText: null, // Shows chart instead
      color: 'text-[var(--accent-purple)]',
      bgColor: 'bg-[var(--accent-purple)]',
    },
    write_todos: {
      icon: ListTodo,
      runningText: 'Updating tasks...',
      completedText: 'Tasks updated',
      color: 'text-[var(--accent-yellow)]',
      bgColor: 'bg-[var(--accent-yellow)]',
    },
  };

  const config = toolConfig[toolCall.name as keyof typeof toolConfig];
  if (!config) return null; // read_todos and others without config are hidden

  const Icon = config.icon;

  // Error state takes priority
  if (isError) {
    return (
      <div className="flex items-center gap-2 py-1.5 text-[var(--accent-red)]">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-xs">
          {typeof toolCall.result === 'string' ? toolCall.result : 'Query failed'}
        </span>
      </div>
    );
  }

  // Running state - show animated indicator (with minimum duration)
  if (isRunning) {
    return (
      <div className="flex items-center gap-2 py-1.5">
        <span className="relative flex h-2 w-2">
          <span
            className={cn(
              'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75',
              config.bgColor
            )}
          />
          <span className={cn('relative inline-flex h-2 w-2 rounded-full', config.bgColor)} />
        </span>
        <Icon className={cn('h-3.5 w-3.5', config.color)} />
        <span className="text-xs text-[var(--text-muted)]">{config.runningText}</span>
      </div>
    );
  }

  // Completed state - show result based on tool type
  if (isCompleted) {
    // SQL tool shows query result (execute_sql + backwards compat query_logfire_data)
    if (
      (toolCall.name === 'execute_sql' || toolCall.name === 'query_logfire_data') &&
      toolCall.result
    ) {
      return <QueryResultDisplay result={toolCall.result} />;
    }

    // generate_chart shows the interactive chart
    if (toolCall.name === 'generate_chart' && toolCall.result) {
      return <ChartResultDisplay result={toolCall.result} />;
    }

    // Tools with completedText show a success indicator
    if (config.completedText) {
      return (
        <div className="flex items-center gap-2 py-1.5">
          <CheckCircle2 className={cn('h-3.5 w-3.5', config.color)} />
          <span className="text-xs text-[var(--text-muted)]">{config.completedText}</span>
        </div>
      );
    }

    return null;
  }

  return null;
}

interface QueryResultDisplayProps {
  result: unknown;
}

type ViewMode = 'sql' | 'data';

function QueryResultDisplay({ result }: QueryResultDisplayProps) {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('data');

  // Parse result to extract sql_used, data, explanation, or error
  let sqlUsed: string | null = null;
  let data: unknown[] | null = null;
  let rowCount: number | null = null;
  let explanation: string | null = null;
  let errorMessage: string | null = null;
  let errorHint: string | null = null;
  let sqlAttempted: string | null = null;

  // Helper to extract rows from data (handles both array and {columns, rows} format)
  const extractRows = (dataField: unknown): unknown[] | null => {
    if (Array.isArray(dataField)) {
      return dataField;
    }
    if (dataField && typeof dataField === 'object' && 'rows' in dataField) {
      const d = dataField as { rows?: unknown };
      if (Array.isArray(d.rows)) {
        return d.rows;
      }
    }
    return null;
  };

  if (typeof result === 'string') {
    try {
      const parsed = JSON.parse(result);
      sqlUsed = parsed.sql_used || null;
      explanation = parsed.explanation || null;
      data = extractRows(parsed.data);
      rowCount = data ? data.length : null;
      // Check for error
      if (parsed.error) {
        errorMessage = parsed.error;
        errorHint = parsed.hint || null;
        sqlAttempted = parsed.sql_attempted || null;
      }
    } catch {
      // Try to extract sql_used from string format
      const sqlMatch = result.match(/"sql_used":\s*"([^"]+)"/);
      if (sqlMatch) {
        sqlUsed = sqlMatch[1].replace(/\\n/g, '\n');
      }
      // Try to extract error from string format
      const errorMatch = result.match(/"error":\s*"([^"]+)"/);
      if (errorMatch) {
        errorMessage = errorMatch[1];
      }
    }
  } else if (typeof result === 'object' && result !== null) {
    const r = result as Record<string, unknown>;
    sqlUsed = typeof r.sql_used === 'string' ? r.sql_used : null;
    explanation = typeof r.explanation === 'string' ? r.explanation : null;
    data = extractRows(r.data);
    rowCount = data ? data.length : null;
    // Check for error
    if (r.error) {
      errorMessage = String(r.error);
      errorHint = typeof r.hint === 'string' ? r.hint : null;
      sqlAttempted = typeof r.sql_attempted === 'string' ? r.sql_attempted : null;
    }
  }

  // If there's an error, display it
  if (errorMessage) {
    return (
      <div className="my-2">
        <div className="flex items-center gap-2 mb-1.5">
          <Database className="h-3.5 w-3.5 text-[var(--accent-red)]" />
          <span className="text-xs font-medium text-[var(--accent-red)]">Query Error</span>
        </div>
        <div className="rounded-lg border border-[var(--accent-red)]/30 bg-[var(--accent-red)]/10 p-3">
          <p className="text-xs text-[var(--text-primary)] mb-1">{errorMessage}</p>
          {errorHint && <p className="text-xs text-[var(--text-muted)]">{errorHint}</p>}
          {sqlAttempted && (
            <details className="mt-2">
              <summary className="text-xs text-[var(--text-muted)] cursor-pointer hover:text-[var(--text-secondary)]">
                Show failed SQL
              </summary>
              <pre className="mt-1 text-xs text-[var(--text-muted)] whitespace-pre-wrap overflow-x-auto">
                {sqlAttempted}
              </pre>
            </details>
          )}
        </div>
      </div>
    );
  }

  if (!sqlUsed) {
    return null;
  }

  // Format SQL for display
  const formattedSql = sqlUsed.replace(/\\n/g, '\n').replace(/\\t/g, '  ');

  const handleCopy = async () => {
    try {
      const textToCopy = viewMode === 'sql' ? formattedSql : JSON.stringify(data, null, 2);
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const toggleView = () => {
    setViewMode((prev) => (prev === 'sql' ? 'data' : 'sql'));
  };

  const hasData = data && data.length > 0;

  return (
    <div className="my-2 group/sql">
      <div className="flex items-center gap-2 mb-1.5">
        <Database className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          {viewMode === 'sql' ? 'SQL Query' : 'Query Results'}
          {rowCount !== null && (
            <span className="ml-2 text-[var(--text-muted)] font-normal">
              ({rowCount} {rowCount === 1 ? 'row' : 'rows'})
            </span>
          )}
        </span>
      </div>
      <div className="relative rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-tertiary)]">
        {/* Action buttons - always visible */}
        <div className="absolute top-2 right-2 flex items-center gap-1 z-10">
          {/* Toggle view button - only show if there's data */}
          {hasData && (
            <button
              onClick={toggleView}
              className={cn(
                'p-1.5 rounded-md',
                'bg-[var(--bg-secondary)] border border-[var(--border-subtle)]',
                'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                'transition-colors'
              )}
              title={viewMode === 'sql' ? 'Show data' : 'Show SQL'}
            >
              {viewMode === 'sql' ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <Code className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          {/* Copy button */}
          <button
            onClick={handleCopy}
            className={cn(
              'p-1.5 rounded-md',
              'bg-[var(--bg-secondary)] border border-[var(--border-subtle)]',
              'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
              'transition-colors',
              copied && 'text-[var(--accent-green)]'
            )}
            title={copied ? 'Copied!' : viewMode === 'sql' ? 'Copy SQL' : 'Copy data'}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Content */}
        {viewMode === 'sql' ? (
          <MarkdownContent content={`\`\`\`sql\n${formattedSql}\n\`\`\``} />
        ) : (
          <DataTableDisplay data={data || []} />
        )}
      </div>
      {/* Explanation - like image alt text */}
      {explanation && (
        <p className="mt-1.5 text-xs text-[var(--text-muted)] italic">{explanation}</p>
      )}
    </div>
  );
}

interface DataTableDisplayProps {
  data: unknown[];
}

function DataTableDisplay({ data }: DataTableDisplayProps) {
  if (!data || data.length === 0) {
    return <div className="p-3 text-xs text-[var(--text-muted)] text-center">No data returned</div>;
  }

  // Get columns from first row
  const firstRow = data[0] as Record<string, unknown>;
  const columns = Object.keys(firstRow);

  // Truncate display if too many rows
  const maxRows = 50;
  const displayData = data.slice(0, maxRows);
  const hasMore = data.length > maxRows;

  return (
    <div className="overflow-auto max-h-64">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-[var(--bg-secondary)]">
          <tr>
            {columns.map((col) => (
              <th
                key={col}
                className="px-2 py-1.5 text-left font-medium text-[var(--text-secondary)] border-b border-[var(--border-subtle)] whitespace-nowrap"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {displayData.map((row, idx) => {
            const r = row as Record<string, unknown>;
            return (
              <tr
                key={idx}
                className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-hover)]"
              >
                {columns.map((col) => (
                  <td
                    key={col}
                    className="px-2 py-1 text-[var(--text-primary)] max-w-[200px] truncate"
                    title={String(r[col] ?? '')}
                  >
                    {formatCellValue(r[col])}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {hasMore && (
        <div className="px-2 py-1.5 text-xs text-[var(--text-muted)] text-center border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          Showing {maxRows} of {data.length} rows
        </div>
      )}
    </div>
  );
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  return String(value);
}

// Chart result display component
interface ChartResultDisplayProps {
  result: unknown;
}

function ChartResultDisplay({ result }: ChartResultDisplayProps) {
  // Parse result to extract chart spec
  let chartSpec = null;
  let errorMessage: string | null = null;

  if (typeof result === 'string') {
    try {
      const parsed = JSON.parse(result);
      if (parsed.success && parsed.chart) {
        chartSpec = parsed.chart;
      } else if (parsed.error) {
        errorMessage = parsed.error;
      }
    } catch {
      errorMessage = 'Failed to parse chart data';
    }
  } else if (typeof result === 'object' && result !== null) {
    const r = result as Record<string, unknown>;
    if (r.success && r.chart) {
      chartSpec = r.chart;
    } else if (r.error) {
      errorMessage = String(r.error);
    }
  }

  // Error state
  if (errorMessage) {
    return (
      <div className="my-2">
        <div className="flex items-center gap-2 mb-1.5">
          <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-red)]" />
          <span className="text-xs font-medium text-[var(--accent-red)]">Chart Error</span>
        </div>
        <div className="rounded-lg border border-[var(--accent-red)]/30 bg-[var(--accent-red)]/10 p-3">
          <p className="text-xs text-[var(--text-primary)]">{errorMessage}</p>
        </div>
      </div>
    );
  }

  // No chart data
  if (!chartSpec) {
    return null;
  }

  // Render chart
  return <ChartRenderer spec={chartSpec} />;
}

