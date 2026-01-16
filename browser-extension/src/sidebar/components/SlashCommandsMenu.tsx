import {
  AlertCircle,
  ArrowLeftRight,
  BarChart3,
  Clock,
  Coins,
  Download,
  FileText,
  HelpCircle,
  type LucideIcon,
  Sparkles,
  Timer,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CustomPrompt } from '@/lib/api';
import {
  CATEGORY_INFO,
  filterCommands,
  getCommandsByCategory,
  SLASH_COMMANDS,
  type SlashCommand,
} from '@/lib/slash-commands';
import { cn } from '@/lib/utils';
import { usePromptsStore } from '@/stores/prompts-store';

// Map icon names to Lucide components
const ICON_MAP: Record<string, LucideIcon> = {
  AlertCircle,
  Timer,
  Clock,
  Zap,
  Coins,
  TrendingUp,
  ArrowLeftRight,
  BarChart3,
  Download,
  FileText,
  HelpCircle,
  Sparkles,
};

// Convert CustomPrompt to SlashCommand
function customPromptToSlashCommand(prompt: CustomPrompt): SlashCommand {
  return {
    id: prompt.id,
    command:
      '/' +
      prompt.name
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, ''),
    label: prompt.name,
    description: prompt.prompt.slice(0, 50) + (prompt.prompt.length > 50 ? '...' : ''),
    category: 'custom',
    icon: 'Sparkles',
    prompt: prompt.prompt,
    isBuiltin: false,
  };
}

interface SlashCommandsMenuProps {
  /** Current input value (should start with "/") */
  query: string;
  /** Called when a command is selected */
  onSelect: (command: SlashCommand) => void;
  /** Called when menu should close */
  onClose: () => void;
  /** Position relative to input */
  position?: { bottom: number };
}

export function SlashCommandsMenu({
  query,
  onSelect,
  onClose,
  position = { bottom: 0 },
}: SlashCommandsMenuProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  const { customPrompts, disabledBuiltinIds, isLoaded, loadPromptsConfig } = usePromptsStore();

  // Load prompts config on mount if not already loaded
  useEffect(() => {
    if (!isLoaded) {
      loadPromptsConfig();
    }
  }, [isLoaded, loadPromptsConfig]);

  // Build the list of all available commands
  const allCommands = useMemo(() => {
    // Get enabled builtin commands
    const enabledBuiltins = SLASH_COMMANDS.filter((cmd) => !disabledBuiltinIds.includes(cmd.id));

    // Get enabled custom commands
    const enabledCustom = customPrompts.filter((p) => p.is_enabled).map(customPromptToSlashCommand);

    return [...enabledCustom, ...enabledBuiltins];
  }, [customPrompts, disabledBuiltinIds]);

  // Filter commands based on query
  const searchQuery = query.startsWith('/') ? query.slice(1) : query;
  const filteredCommands = filterCommands(searchQuery, allCommands);

  // Group by category if showing all, otherwise flat list
  const showGrouped = searchQuery.length === 0;
  const commandsByCategory = showGrouped ? getCommandsByCategory(allCommands) : null;

  // Flat list for keyboard navigation
  const flatCommands = showGrouped
    ? Object.entries(commandsByCategory || {})
        .sort(([a], [b]) => CATEGORY_INFO[a].order - CATEGORY_INFO[b].order)
        .flatMap(([, cmds]) => cmds)
    : filteredCommands;

  // Reset selection when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, []);

  // Scroll handler - called by CommandItem when it becomes selected
  const scrollItemIntoView = useCallback((element: HTMLButtonElement | null) => {
    if (element && menuRef.current) {
      const menu = menuRef.current;
      const menuRect = menu.getBoundingClientRect();
      const itemRect = element.getBoundingClientRect();

      if (itemRect.top < menuRect.top) {
        menu.scrollTop -= menuRect.top - itemRect.top;
      } else if (itemRect.bottom > menuRect.bottom) {
        menu.scrollTop += itemRect.bottom - menuRect.bottom;
      }
    }
  }, []);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => (prev < flatCommands.length - 1 ? prev + 1 : 0));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => (prev > 0 ? prev - 1 : flatCommands.length - 1));
          break;
        case 'Enter':
          e.preventDefault();
          if (flatCommands[selectedIndex]) {
            onSelect(flatCommands[selectedIndex]);
          }
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
        case 'Tab':
          e.preventDefault();
          if (flatCommands[selectedIndex]) {
            onSelect(flatCommands[selectedIndex]);
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [flatCommands, selectedIndex, onSelect, onClose]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  if (flatCommands.length === 0) {
    return (
      <div
        ref={menuRef}
        className="absolute left-0 right-0 z-50 rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] shadow-lg"
        style={{ bottom: position.bottom }}
      >
        <div className="py-2 px-3 text-xs text-[var(--text-muted)] text-center">
          No commands found
        </div>
      </div>
    );
  }

  let itemIndex = 0;

  return (
    <div
      ref={menuRef}
      className="absolute left-0 right-0 z-50 max-h-64 overflow-y-auto rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] shadow-lg"
      style={{ bottom: position.bottom }}
    >
      {showGrouped
        ? // Grouped view
          Object.entries(commandsByCategory || {})
            .sort(([a], [b]) => CATEGORY_INFO[a].order - CATEGORY_INFO[b].order)
            .map(([category, commands]) => (
              <div key={category}>
                <div className="px-2.5 py-1 text-2xs font-medium uppercase tracking-wider text-[var(--text-muted)] bg-[var(--bg-secondary)] sticky top-0">
                  {CATEGORY_INFO[category]?.name || category}
                </div>
                {commands.map((cmd) => {
                  const currentIndex = itemIndex++;
                  return (
                    <CommandItem
                      key={cmd.id}
                      command={cmd}
                      isSelected={selectedIndex === currentIndex}
                      onSelect={() => onSelect(cmd)}
                      onHover={() => setSelectedIndex(currentIndex)}
                      onScrollIntoView={scrollItemIntoView}
                    />
                  );
                })}
              </div>
            ))
        : // Flat filtered view
          filteredCommands.map((cmd, index) => (
            <CommandItem
              key={cmd.id}
              command={cmd}
              isSelected={selectedIndex === index}
              onSelect={() => onSelect(cmd)}
              onHover={() => setSelectedIndex(index)}
              onScrollIntoView={scrollItemIntoView}
            />
          ))}
    </div>
  );
}

interface CommandItemProps {
  command: SlashCommand;
  isSelected: boolean;
  onSelect: () => void;
  onHover: () => void;
  onScrollIntoView: (element: HTMLButtonElement | null) => void;
}

function CommandItem({
  command,
  isSelected,
  onSelect,
  onHover,
  onScrollIntoView,
}: CommandItemProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const IconComponent = ICON_MAP[command.icon];

  // Scroll into view when selected
  useEffect(() => {
    if (isSelected) {
      onScrollIntoView(buttonRef.current);
    }
  }, [isSelected, onScrollIntoView]);

  return (
    <button
      ref={buttonRef}
      onClick={onSelect}
      onMouseEnter={onHover}
      className={cn(
        'w-full flex items-center gap-2.5 px-2.5 py-1.5 text-left transition-colors',
        isSelected
          ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
      )}
    >
      <span
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded',
          'bg-[var(--bg-tertiary)]'
        )}
      >
        {IconComponent ? (
          <IconComponent className="h-3 w-3 text-[var(--text-muted)]" />
        ) : (
          <HelpCircle className="h-3 w-3 text-[var(--text-muted)]" />
        )}
      </span>
      <div className="flex-1 min-w-0 flex items-center gap-2">
        <span className="font-medium text-xs text-[var(--text-primary)]">{command.label}</span>
        <span className="text-2xs text-[var(--text-muted)] font-mono">{command.command}</span>
      </div>
      <span className="text-2xs text-[var(--text-muted)] truncate max-w-[120px] hidden sm:block">
        {command.description}
      </span>
    </button>
  );
}
