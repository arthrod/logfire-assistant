import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ConnectionStatusProps {
  isConnected: boolean;
  isConnecting: boolean;
  onReconnect: () => void;
  children?: ReactNode;
}

export function ConnectionStatus({
  isConnected,
  isConnecting,
  onReconnect,
  children,
}: ConnectionStatusProps) {
  return (
    <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
      {/* Left side slot (model selector) */}
      {children}

      <div className="flex items-center gap-2">
        {/* Reconnect button */}
        {!isConnected && !isConnecting && (
          <button
            onClick={onReconnect}
            className={cn(
              'flex items-center gap-1 rounded px-1.5 py-0.5',
              'hover:bg-[var(--bg-hover)] text-[var(--accent-cyan)]'
            )}
          >
            <RefreshCw className="h-3 w-3" />
            <span>Retry</span>
          </button>
        )}

        {/* Connection indicator */}
        <div className="flex items-center gap-1.5">
          {isConnecting ? (
            <RefreshCw className="h-3 w-3 animate-spin text-[var(--accent-cyan)]" />
          ) : isConnected ? (
            <span className="dot-indicator dot-green" />
          ) : (
            <span className="dot-indicator dot-red" />
          )}
          <span>{isConnecting ? 'Connecting...' : isConnected ? 'Connected' : 'Disconnected'}</span>
        </div>
      </div>
    </div>
  );
}
