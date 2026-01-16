import { ArrowRight, Folder, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useProjectsStore } from '@/stores/projects-store';

interface ProjectSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (projectId: string) => void;
  onAddProject?: () => void;
}

export function ProjectSelectModal({
  isOpen,
  onClose,
  onSelect,
  onAddProject,
}: ProjectSelectModalProps) {
  const { projects, setCurrentProject, getCurrentProject } = useProjectsStore();
  const currentProject = getCurrentProject();
  const [selected, setSelected] = useState<string | null>(currentProject?.id || null);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (selected) {
      setCurrentProject(selected, true); // true = user manually selected
      onSelect(selected);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-sm mx-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">Select Project</h2>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          <p className="mb-4 text-xs text-[var(--text-muted)]">
            Choose which Logfire project to use for this chat:
          </p>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => setSelected(project.id)}
                className={cn(
                  'flex items-center gap-3 w-full p-3 rounded-lg border transition-colors text-left',
                  selected === project.id
                    ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/10'
                    : 'border-[var(--border-default)] hover:bg-[var(--bg-hover)]'
                )}
              >
                <Folder
                  className={cn(
                    'h-5 w-5',
                    selected === project.id
                      ? 'text-[var(--accent-cyan)]'
                      : 'text-[var(--text-muted)]'
                  )}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {project.name}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {project.environments?.length || 0} environments
                    {project.is_default && ' • Default'}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Add project option */}
          {onAddProject && (
            <button
              onClick={onAddProject}
              className="flex items-center gap-2 w-full mt-3 p-3 rounded-lg border border-dashed border-[var(--border-default)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span className="text-xs">Add new project</span>
            </button>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-[var(--border-default)] px-4 py-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selected}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'bg-[var(--accent-cyan)] text-[var(--bg-primary)] hover:bg-[var(--accent-teal)]'
            )}
          >
            Start Chat
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
