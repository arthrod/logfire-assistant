import {
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  ListChecks,
  Loader2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { Todo } from '@/types';

interface TodosWidgetProps {
  todos: Todo[];
  isAgentResponding?: boolean;
}

export function TodosWidget({ todos, isAgentResponding = false }: TodosWidgetProps) {
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [startTime] = useState(() => Date.now());
  const [elapsedTime, setElapsedTime] = useState(0);
  const prevTodosRef = useRef<Todo[]>([]);

  // Track elapsed time - stop when agent finishes responding
  useEffect(() => {
    if (!todos || todos.length === 0) return;

    const allDone = todos.every((t) => t.status === 'completed');

    // Only run timer if agent is actively responding AND not all done
    if (isAgentResponding && !allDone) {
      const interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [todos, startTime, isAgentResponding]);

  // Track previous todos for animation detection
  useEffect(() => {
    prevTodosRef.current = todos || [];
  }, [todos]);

  if (!todos || todos.length === 0) return null;

  const completed = todos.filter((t) => t.status === 'completed').length;
  const total = todos.length;
  const progress = Math.round((completed / total) * 100);
  const isAllDone = completed === total;
  const inProgressTodo = todos.find((t) => t.status === 'in_progress');

  // Determine if we should show collapsed preview (>5 todos)
  const shouldShowPreview = total > 5 && isCollapsed;

  // Format elapsed time
  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  return (
    <div
      className={cn(
        'rounded-lg overflow-hidden transition-all duration-300',
        isAllDone
          ? 'bg-[var(--accent-green)]/5'
          : 'bg-[var(--bg-tertiary)] border border-[var(--border-subtle)]'
      )}
    >
      {/* Header - always visible, clickable to toggle */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="flex w-full items-center gap-2 px-3 py-2 hover:bg-[var(--bg-secondary)]/50 transition-colors"
      >
        <ListChecks
          className={cn(
            'h-3.5 w-3.5 flex-shrink-0',
            isAllDone ? 'text-[var(--accent-green)]' : 'text-[var(--accent-cyan)]'
          )}
        />
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          {isAllDone ? 'Tasks Complete' : 'Task Progress'}
        </span>

        {/* Progress indicator */}
        <div className="flex items-center gap-2 ml-auto">
          {/* Elapsed time */}
          {!isAllDone && elapsedTime > 0 && (
            <span className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
              <Clock className="h-3 w-3" />
              {formatTime(elapsedTime)}
            </span>
          )}

          {/* Progress badge */}
          <span
            className={cn(
              'px-2 py-0.5 rounded-full text-[10px] font-medium tabular-nums',
              isAllDone
                ? 'bg-[var(--accent-green)]/15 text-[var(--accent-green)]'
                : 'bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)]'
            )}
          >
            {completed}/{total} ({progress}%)
          </span>

          {isCollapsed ? (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          )}
        </div>
      </button>

      {/* Progress bar */}
      <div className="h-1 bg-[var(--bg-secondary)]">
        <div
          className={cn(
            'h-full transition-all duration-500 ease-out',
            isAllDone ? 'bg-[var(--accent-green)]' : 'bg-[var(--accent-cyan)]'
          )}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Collapsed preview - shows current task inline */}
      {shouldShowPreview && inProgressTodo && (
        <div className="px-3 py-2 flex items-center gap-2 text-xs border-t border-[var(--border-subtle)]">
          <Loader2 className="h-3 w-3 text-[var(--accent-cyan)] animate-spin flex-shrink-0" />
          <span className="text-[var(--accent-cyan)] truncate">
            {inProgressTodo.active_form || inProgressTodo.content}
          </span>
          <span className="text-[var(--text-muted)] ml-auto text-[10px]">
            +{total - completed - 1} more
          </span>
        </div>
      )}

      {/* Expanded todo items */}
      {!isCollapsed && (
        <div className="px-3 py-2 space-y-0.5 max-h-[250px] overflow-y-auto border-t border-[var(--border-subtle)]">
          {todos.map((todo, index) => (
            <TodoItem
              key={`${todo.content}-${index}`}
              todo={todo}
              index={index}
              isNew={
                prevTodosRef.current.length > 0 &&
                !prevTodosRef.current.some((t) => t.content === todo.content)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface TodoItemProps {
  todo: Todo;
  index: number;
  isNew?: boolean;
}

function TodoItem({ todo, isNew }: TodoItemProps) {
  // Show active_form for in_progress, content for others
  const displayText =
    todo.status === 'in_progress' ? todo.active_form || todo.content : todo.content;

  return (
    <div
      className={cn(
        'flex items-start gap-2 py-1.5 px-1 rounded text-xs transition-all duration-300',
        // Status-based styles
        todo.status === 'completed' && 'text-[var(--text-muted)]',
        todo.status === 'in_progress' && 'text-[var(--accent-cyan)] bg-[var(--accent-cyan)]/5',
        todo.status === 'pending' && 'text-[var(--text-secondary)]',
        // Animation for new items
        isNew && 'animate-slide-in'
      )}
    >
      {/* Status icon */}
      <div className="flex-shrink-0 mt-0.5">
        {todo.status === 'completed' && (
          <CheckCircle className="h-3.5 w-3.5 text-[var(--accent-green)] animate-check-in" />
        )}
        {todo.status === 'in_progress' && (
          <div className="relative">
            <Loader2 className="h-3.5 w-3.5 text-[var(--accent-cyan)] animate-spin" />
            <div className="absolute inset-0 h-3.5 w-3.5 rounded-full animate-pulse-ring bg-[var(--accent-cyan)]/20" />
          </div>
        )}
        {todo.status === 'pending' && <Circle className="h-3.5 w-3.5 text-[var(--text-muted)]" />}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <span
          className={cn(
            'leading-tight block',
            todo.status === 'completed' && 'line-through opacity-70',
            todo.status === 'in_progress' && 'font-medium'
          )}
        >
          {displayText}
        </span>
      </div>
    </div>
  );
}
