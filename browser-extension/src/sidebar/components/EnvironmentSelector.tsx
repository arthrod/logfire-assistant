import { Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useEnvironmentStore } from '@/stores/environment-store';
import { useProjectsStore } from '@/stores/projects-store';

interface EnvironmentSelectorProps {
  onSelect?: (environments: string[]) => void;
  onRefresh?: () => void;
  disabled?: boolean;
}

export function EnvironmentSelector({
  onSelect,
  onRefresh,
  disabled = false,
}: EnvironmentSelectorProps) {
  const { getCurrentProject, updateProject } = useProjectsStore();
  const currentProject = getCurrentProject();
  const [saving, setSaving] = useState(false);

  const {
    environments,
    selected,
    loading,
    cached,
    setCurrentProject,
    loadEnvironmentsFromProject,
    syncEnvironments,
    setSelected,
  } = useEnvironmentStore();

  // Sync with project store - load environments when project or its environments change
  useEffect(() => {
    if (currentProject) {
      setCurrentProject(currentProject.id);
      // Load environments from project data directly
      loadEnvironmentsFromProject(currentProject.id, currentProject.environments || []);
    } else {
      setCurrentProject(null);
    }
  }, [
    currentProject?.id,
    currentProject?.environments, // Load environments from project data directly
    loadEnvironmentsFromProject,
    currentProject,
    setCurrentProject,
  ]);

  // No project selected
  if (!currentProject) {
    return <div className="px-3 py-2 text-xs text-[var(--text-muted)]">Select a project first</div>;
  }

  // No environments yet
  if (environments.length === 0 && !loading) {
    return (
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="text-xs text-[var(--text-muted)]">No environments found</span>
        <button
          onClick={() => syncEnvironments(currentProject.id)}
          className="text-xs text-[var(--accent-cyan)] hover:underline"
        >
          Sync now
        </button>
      </div>
    );
  }

  const toggleEnvironment = async (env: string) => {
    if (disabled || saving || !currentProject) return;

    const newSelected = selected.includes(env)
      ? selected.filter((e) => e !== env)
      : [...selected, env];

    // Ensure at least one is selected
    if (newSelected.length === 0) return;

    // Update local state immediately for responsiveness
    setSelected(newSelected);
    onSelect?.(newSelected);

    // Save to database
    setSaving(true);
    try {
      const updatedEnvs = await api.updateProjectDefaultEnvironments(
        currentProject.id,
        newSelected
      );
      updateProject(currentProject.id, { environments: updatedEnvs });
    } catch (error) {
      console.error('Failed to save environment selection:', error);
      // Revert on error
      setSelected(selected);
    } finally {
      setSaving(false);
    }
  };

  const handleRefresh = () => {
    if (currentProject) {
      syncEnvironments(currentProject.id);
      onRefresh?.();
    }
  };

  return (
    <div className={cn('flex items-center gap-2 px-3 py-2', disabled && 'opacity-50')}>
      <div className="flex items-center gap-1">
        <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">Env:</span>
        {saving && <Loader2 className="h-3 w-3 animate-spin text-[var(--accent-cyan)]" />}
      </div>
      <div className="flex flex-wrap gap-1 flex-1">
        {environments.map((env) => {
          const isSelected = selected.includes(env);
          const isOnlySelected = isSelected && selected.length === 1;
          return (
            <button
              key={env}
              onClick={() => toggleEnvironment(env)}
              disabled={disabled || saving || isOnlySelected}
              title={isOnlySelected ? 'At least one environment must be selected' : undefined}
              className={cn(
                'px-2 py-0.5 text-xs rounded transition-colors',
                isSelected
                  ? 'bg-[var(--accent-cyan)] text-[var(--bg-primary)]'
                  : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]',
                (disabled || saving) && 'opacity-50',
                (disabled || isOnlySelected) && 'cursor-not-allowed'
              )}
            >
              {env}
            </button>
          );
        })}
      </div>
      <button
        onClick={handleRefresh}
        disabled={loading || disabled || saving}
        className={cn(
          'p-1 rounded transition-colors',
          'hover:bg-[var(--bg-hover)] text-[var(--text-muted)]',
          'disabled:opacity-50 disabled:cursor-not-allowed'
        )}
        title={cached ? 'Refresh environments (cached)' : 'Refresh environments'}
      >
        <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
      </button>
    </div>
  );
}
