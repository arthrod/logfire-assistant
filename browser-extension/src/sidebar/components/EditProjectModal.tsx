import { Loader2, Lock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { Project, ProjectUpdate } from '@/types/project';

interface EditProjectModalProps {
  isOpen: boolean;
  project: Project | null;
  onClose: () => void;
  onSubmit: (projectId: string, data: ProjectUpdate) => Promise<void>;
}

export function EditProjectModal({ isOpen, project, onClose, onSubmit }: EditProjectModalProps) {
  const [token, setToken] = useState('');
  const [region, setRegion] = useState<'us' | 'eu'>('us');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset form when project changes
  useEffect(() => {
    if (project) {
      setToken(''); // Don't show existing token for security
      setRegion(project.logfire_data_region);
      setError(null);
    }
  }, [project]);

  if (!isOpen || !project) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const updateData: ProjectUpdate = {};

      // Only include changed fields (name is NOT editable)
      if (token) {
        // Only update token if a new one was provided
        updateData.logfire_read_token = token;
      }
      if (region !== project.logfire_data_region) {
        updateData.logfire_data_region = region;
      }

      // Only call API if there are changes
      if (Object.keys(updateData).length > 0) {
        await onSubmit(project.id, updateData);
      }

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-[var(--bg-primary)] p-4 shadow-xl mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Edit Project</h2>
          <button
            onClick={onClose}
            className="p-1 rounded text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Project Name (Read-only) */}
          <div className="mb-4">
            <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Project Name
              <Lock className="h-3 w-3 text-[var(--text-muted)]" />
            </label>
            <div
              className={cn(
                'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)]',
                'px-3 py-2 text-sm text-[var(--text-muted)]'
              )}
            >
              {project.logfire_organization && (
                <span className="text-[var(--text-muted)]">{project.logfire_organization}/</span>
              )}
              <span className="text-[var(--text-primary)]">{project.name}</span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Name is determined by your Logfire read token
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
              placeholder={
                project.token_preview ? `Current: ${project.token_preview}` : 'pylf_v1_...'
              }
              className={cn(
                'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)]',
                'px-3 py-2 text-sm font-mono text-[var(--text-primary)]',
                'focus:border-[var(--accent-cyan)] focus:outline-none'
              )}
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Leave empty to keep current token. Changing token will update project name.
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
              disabled={loading}
              className={cn(
                'flex-1 py-2 rounded-lg text-sm font-medium',
                'bg-[var(--accent-cyan)] text-[var(--bg-primary)]',
                'disabled:opacity-50 disabled:cursor-not-allowed'
              )}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
