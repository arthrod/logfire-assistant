import { Check, ChevronDown, Folder } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useProjectsStore } from '@/stores/projects-store';

interface ProjectSelectorProps {
  onProjectChange?: (projectId: string) => void;
  compact?: boolean;
}

export function ProjectSelector({ onProjectChange, compact = false }: ProjectSelectorProps) {
  const { projects, loading, setCurrentProject, getCurrentProject } = useProjectsStore();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentProject = getCurrentProject();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (project: (typeof projects)[0]) => {
    setCurrentProject(project.id, true); // true = user manually selected
    onProjectChange?.(project.id);
    setIsOpen(false);
  };

  if (loading) {
    return <div className="px-3 py-2 text-xs text-[var(--text-muted)]">Loading projects...</div>;
  }

  if (projects.length === 0) {
    return <div className="px-3 py-2 text-xs text-[var(--text-muted)]">No projects configured</div>;
  }

  if (projects.length === 1) {
    // Single project - just show name
    return compact ? null : (
      <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-[var(--text-secondary)]">
        <Folder className="h-3.5 w-3.5" />
        <span>{projects[0].name}</span>
      </div>
    );
  }

  // Multiple projects - dropdown
  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center gap-2 px-3 py-1.5 rounded transition-colors',
          'text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]',
          compact && 'px-2'
        )}
      >
        <Folder className="h-3.5 w-3.5" />
        <span className={cn(compact && 'hidden sm:inline')}>
          {currentProject?.name || 'Select project'}
        </span>
        <ChevronDown
          className={cn('h-3 w-3 transition-transform', isOpen && 'transform rotate-180')}
        />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div
          className={cn(
            'absolute left-0 top-full mt-1 min-w-[180px] rounded-lg border',
            'border-[var(--border-default)] bg-[var(--bg-secondary)] shadow-lg',
            'z-50'
          )}
        >
          {projects.map((project) => (
            <button
              key={project.id}
              onClick={() => handleSelect(project)}
              className={cn(
                'flex items-center gap-2 w-full px-3 py-2 text-left text-xs',
                'hover:bg-[var(--bg-hover)] transition-colors first:rounded-t-lg last:rounded-b-lg',
                currentProject?.id === project.id && 'text-[var(--accent-cyan)]'
              )}
            >
              {currentProject?.id === project.id ? (
                <Check className="h-3 w-3" />
              ) : (
                <span className="w-3" />
              )}
              <span>{project.name}</span>
              {project.is_default && (
                <span className="ml-auto text-2xs text-[var(--text-muted)]">default</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
