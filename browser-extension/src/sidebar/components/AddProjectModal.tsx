import { Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface AddProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { token: string; region: 'us' | 'eu' }) => Promise<void>;
}

export function AddProjectModal({ isOpen, onClose, onSubmit }: AddProjectModalProps) {
  const [token, setToken] = useState('');
  const [region, setRegion] = useState<'us' | 'eu'>('us');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Client-side validation
    if (token.length < 10) {
      setError('Logfire read token must be at least 10 characters');
      setLoading(false);
      return;
    }

    try {
      await onSubmit({ token, region });
      setToken('');
      setRegion('us');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-[var(--bg-primary)] p-4 shadow-xl mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Add New Project</h2>
          <button
            onClick={onClose}
            className="p-1 rounded text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Info */}
          <div className="mb-4 p-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-default)]">
            <p className="text-xs text-[var(--text-muted)]">
              Project name will be automatically detected from your Logfire read token.
            </p>
          </div>

          {/* Read Token */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Logfire Read Token
            </label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="pylf_v1_..."
              required
              className={cn(
                'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)]',
                'px-3 py-2 text-sm font-mono text-[var(--text-primary)]',
                'focus:border-[var(--accent-cyan)] focus:outline-none'
              )}
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Get your read token from{' '}
              <a
                href="https://logfire.pydantic.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent-cyan)] hover:underline"
              >
                Logfire Settings
              </a>
            </p>
          </div>

          {/* Data Region */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Data Region
            </label>
            <div className="flex gap-2">
              {(['us', 'eu'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegion(r)}
                  className={cn(
                    'flex-1 py-2 rounded-lg border text-sm font-medium transition-colors',
                    region === r
                      ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/10 text-[var(--accent-cyan)]'
                      : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  )}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 text-sm text-[var(--accent-red)] bg-[var(--accent-red)]/10 p-2 rounded">
              {error}
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className={cn(
                'flex-1 py-2 rounded-lg border border-[var(--border-default)]',
                'text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              )}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !token}
              className={cn(
                'flex-1 py-2 rounded-lg text-sm font-medium',
                'bg-[var(--accent-cyan)] text-[var(--bg-primary)]',
                'disabled:opacity-50 disabled:cursor-not-allowed'
              )}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : 'Add & Sync'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
