import { Activity, Coins, GitCompare, Search, Zap } from 'lucide-react';
import { QUICK_ACTIONS } from '@/lib/constants';

interface QuickActionsProps {
  onAction: (prompt: string) => void;
  hasTraceId: boolean;
}

const iconMap = {
  'analyze-trace': Zap,
  'find-errors': Search,
  'compare-traces': GitCompare,
  'llm-usage': Coins,
  'health-check': Activity,
} as const;

export function QuickActions({ onAction, hasTraceId }: QuickActionsProps) {
  const filteredActions = QUICK_ACTIONS.filter((action) => !action.requiresTraceId || hasTraceId);

  return (
    <div className="flex flex-col gap-2 w-full max-w-sm">
      <p className="text-xs text-center text-[var(--text-muted)] mb-2">Quick actions</p>
      <div className="grid grid-cols-1 gap-2">
        {filteredActions.map((action) => {
          const Icon = iconMap[action.id as keyof typeof iconMap];
          return (
            <button
              key={action.id}
              onClick={() => onAction(action.prompt)}
              className="quick-action-btn flex items-center gap-2 text-left"
            >
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--accent-cyan)]" />}
              <span>{action.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
