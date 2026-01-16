import { Edit2, Loader2, RefreshCw, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { Project } from '@/types/project';

interface ProjectCardProps {
  project: Project;
  isSyncing: boolean;
  onSync: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
  onUpdateDefaultEnvs: (envNames: string[]) => Promise<void>;
}

export function ProjectCard({
  project,
  isSyncing,
  onSync,
  onEdit,
  onDelete,
  onSetDefault,
  onUpdateDefaultEnvs,
}: ProjectCardProps) {
  const [savingEnvs, setSavingEnvs] = useState(false);

  const defaultEnvs = project.environments
    .filter((e) => e.is_default)
    .map((e) => e.environment_name);

  const handleEnvToggle = async (envName: string) => {
    const isCurrentlyDefault = defaultEnvs.includes(envName);
    let newDefaults: string[];

    if (isCurrentlyDefault) {
      // Don't allow removing the last default
      if (defaultEnvs.length <= 1) return;
      newDefaults = defaultEnvs.filter((e) => e !== envName);
    } else {
      newDefaults = [...defaultEnvs, envName];
    }

    setSavingEnvs(true);
    try {
      await onUpdateDefaultEnvs(newDefaults);
    } finally {
      setSavingEnvs(false);
    }
  };

  return (
    <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--accent-cyan)]/10">
            <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-green)]" />
            <span className="font-medium text-xs">
              {project.logfire_organization && (
                <span className="text-[var(--text-muted)]">{project.logfire_organization}/</span>
              )}
              <span className="text-[var(--accent-cyan)]">{project.name}</span>
            </span>
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (!project.is_default) {
                onSetDefault();
              }
            }}
            className={cn(
              'p-1.5 rounded transition-colors',
              project.is_default ? 'cursor-default' : 'hover:bg-[var(--bg-hover)] cursor-pointer'
            )}
            title={project.is_default ? 'Default project' : 'Set as default'}
          >
            <Star
              className={cn(
                'h-4 w-4',
                project.is_default
                  ? 'fill-[var(--accent-yellow)] text-[var(--accent-yellow)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--accent-yellow)]'
              )}
            />
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onSync}
            disabled={isSyncing}
            className={cn(
              'p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
              isSyncing && 'animate-spin'
            )}
            title="Sync environments"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onEdit}
            className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            title="Edit project"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--accent-red)] hover:bg-[var(--accent-red)]/10"
            title="Delete project"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Token & Region */}
      <div className="text-xs text-[var(--text-muted)] mb-2">
        {project.token_preview} • {project.logfire_data_region.toUpperCase()}
      </div>

      {/* Environments */}
      <div className="text-xs">
        <div className="flex items-center gap-1 mb-1.5">
          <span className="text-[var(--text-secondary)]">Default environments:</span>
          {savingEnvs && <Loader2 className="h-3 w-3 animate-spin text-[var(--accent-cyan)]" />}
        </div>
        {project.environments.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {project.environments.map((env) => {
              const isDefault = defaultEnvs.includes(env.environment_name);
              const isOnlyDefault = isDefault && defaultEnvs.length === 1;
              return (
                <button
                  key={env.id}
                  onClick={() => handleEnvToggle(env.environment_name)}
                  disabled={savingEnvs || isOnlyDefault}
                  title={
                    isOnlyDefault
                      ? 'At least one environment must be selected'
                      : isDefault
                        ? 'Remove from defaults'
                        : 'Add to defaults'
                  }
                  className={cn(
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded transition-colors',
                    isDefault
                      ? 'bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)]'
                      : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:bg-[var(--accent-cyan)]/10 hover:text-[var(--accent-cyan)]',
                    savingEnvs && 'opacity-50',
                    isOnlyDefault && 'cursor-not-allowed'
                  )}
                >
                  <div
                    className={cn(
                      'h-2 w-2 rounded-sm border',
                      isDefault
                        ? 'bg-[var(--accent-cyan)] border-[var(--accent-cyan)]'
                        : 'border-[var(--text-muted)]'
                    )}
                  />
                  {env.environment_name}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="text-[var(--text-muted)] italic">Not synced yet</span>
        )}
      </div>
    </div>
  );
}
