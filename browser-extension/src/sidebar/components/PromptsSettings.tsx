import { ChevronDown, ChevronUp, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CustomPrompt } from '@/lib/api';
import { SLASH_COMMANDS, type SlashCommand } from '@/lib/slash-commands';
import { cn } from '@/lib/utils';
import { usePromptsStore } from '@/stores/prompts-store';

export function PromptsSettings() {
  const {
    customPrompts,
    disabledBuiltinIds,
    isLoading,
    isLoaded,
    loadPromptsConfig,
    addCustomPrompt,
    updateCustomPrompt,
    deleteCustomPrompt,
    toggleBuiltinPrompt,
  } = usePromptsStore();

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<CustomPrompt | null>(null);
  const [showBuiltins, setShowBuiltins] = useState(true);

  // Load prompts on mount
  useEffect(() => {
    if (!isLoaded) {
      loadPromptsConfig();
    }
  }, [isLoaded, loadPromptsConfig]);

  return (
    <div className="space-y-4">
      {/* Custom Prompts Section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">Custom Prompts</h3>
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-1 text-xs text-[var(--accent-cyan)] hover:underline"
          >
            <Plus className="h-3 w-3" />
            Add Prompt
          </button>
        </div>

        {customPrompts.length === 0 && !showAddForm ? (
          <div className="text-center py-4 rounded-lg border border-dashed border-[var(--border-default)] text-xs text-[var(--text-muted)]">
            No custom prompts yet. Add one to get started.
          </div>
        ) : (
          <div className="space-y-2">
            {customPrompts.map((prompt) =>
              editingPrompt?.id === prompt.id ? (
                <PromptForm
                  key={prompt.id}
                  initialName={prompt.name}
                  initialPrompt={prompt.prompt}
                  onSubmit={async (name, promptText) => {
                    await updateCustomPrompt(prompt.id, { name, prompt: promptText });
                    setEditingPrompt(null);
                  }}
                  onCancel={() => setEditingPrompt(null)}
                  isLoading={isLoading}
                  submitLabel="Save"
                />
              ) : (
                <CustomPromptCard
                  key={prompt.id}
                  prompt={prompt}
                  onEdit={() => setEditingPrompt(prompt)}
                  onDelete={() => deleteCustomPrompt(prompt.id)}
                  onToggle={(enabled) => updateCustomPrompt(prompt.id, { is_enabled: enabled })}
                />
              )
            )}
          </div>
        )}

        {showAddForm && (
          <div className="mt-2">
            <PromptForm
              onSubmit={async (name, prompt) => {
                await addCustomPrompt(name, prompt);
                setShowAddForm(false);
              }}
              onCancel={() => setShowAddForm(false)}
              isLoading={isLoading}
              submitLabel="Add"
            />
          </div>
        )}
      </div>

      {/* Built-in Prompts Section */}
      <div>
        <button
          onClick={() => setShowBuiltins(!showBuiltins)}
          className="flex items-center justify-between w-full mb-3"
        >
          <h3 className="text-sm font-medium text-[var(--text-primary)]">Built-in Prompts</h3>
          {showBuiltins ? (
            <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          )}
        </button>

        {showBuiltins && (
          <div className="space-y-1">
            {SLASH_COMMANDS.map((cmd) => (
              <BuiltinPromptRow
                key={cmd.id}
                command={cmd}
                isEnabled={!disabledBuiltinIds.includes(cmd.id)}
                onToggle={(enabled) => toggleBuiltinPrompt(cmd.id, enabled)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface CustomPromptCardProps {
  prompt: CustomPrompt;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: (enabled: boolean) => void;
}

function CustomPromptCard({ prompt, onEdit, onDelete, onToggle }: CustomPromptCardProps) {
  const [showConfirm, setShowConfirm] = useState(false);

  return (
    <div
      className={cn(
        'rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3',
        !prompt.is_enabled && 'opacity-60'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-[var(--text-primary)]">{prompt.name}</span>
            <span className="text-2xs text-[var(--text-muted)] font-mono">
              /{prompt.name.toLowerCase().replace(/\s+/g, '-')}
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-2">{prompt.prompt}</p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Toggle */}
          <button
            onClick={() => onToggle(!prompt.is_enabled)}
            className={cn(
              'relative h-5 w-9 rounded-full transition-colors',
              prompt.is_enabled ? 'bg-[var(--accent-cyan)]' : 'bg-[var(--bg-tertiary)]'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform',
                prompt.is_enabled ? 'left-[18px]' : 'left-0.5'
              )}
            />
          </button>

          {/* Edit */}
          <button
            onClick={onEdit}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          {/* Delete */}
          {showConfirm ? (
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  onDelete();
                  setShowConfirm(false);
                }}
                className="px-2 py-1 text-2xs bg-[var(--accent-red)] text-white rounded"
              >
                Delete
              </button>
              <button
                onClick={() => setShowConfirm(false)}
                className="px-2 py-1 text-2xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowConfirm(true)}
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--accent-red)] hover:bg-[var(--bg-hover)] rounded"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface BuiltinPromptRowProps {
  command: SlashCommand;
  isEnabled: boolean;
  onToggle: (enabled: boolean) => void;
}

function BuiltinPromptRow({ command, isEnabled, onToggle }: BuiltinPromptRowProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between py-2 px-3 rounded-lg hover:bg-[var(--bg-hover)]',
        !isEnabled && 'opacity-60'
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xs font-medium text-[var(--text-primary)]">{command.label}</span>
        <span className="text-2xs text-[var(--text-muted)] font-mono">{command.command}</span>
      </div>

      <button
        onClick={() => onToggle(!isEnabled)}
        className={cn(
          'relative h-5 w-9 rounded-full transition-colors shrink-0',
          isEnabled ? 'bg-[var(--accent-cyan)]' : 'bg-[var(--bg-tertiary)]'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform',
            isEnabled ? 'left-[18px]' : 'left-0.5'
          )}
        />
      </button>
    </div>
  );
}

interface PromptFormProps {
  initialName?: string;
  initialPrompt?: string;
  onSubmit: (name: string, prompt: string) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  submitLabel: string;
}

function PromptForm({
  initialName = '',
  initialPrompt = '',
  onSubmit,
  onCancel,
  isLoading,
  submitLabel,
}: PromptFormProps) {
  const [name, setName] = useState(initialName);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !prompt.trim()) {
      setError('Name and prompt are required');
      return;
    }
    try {
      await onSubmit(name.trim(), prompt.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3 space-y-3"
    >
      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., My Query"
          maxLength={100}
          className={cn(
            'w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]',
            'focus:border-[var(--accent-cyan)] focus:outline-none'
          )}
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
          Prompt
        </label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="What should the AI do when this command is selected?"
          maxLength={2000}
          rows={3}
          className={cn(
            'w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]',
            'focus:border-[var(--accent-cyan)] focus:outline-none resize-none'
          )}
        />
        <div className="mt-1 text-right text-2xs text-[var(--text-muted)]">
          {prompt.length}/2000
        </div>
      </div>

      {error && <div className="text-xs text-[var(--accent-red)]">{error}</div>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading || !name.trim() || !prompt.trim()}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md',
            'bg-[var(--accent-cyan)] text-[var(--bg-primary)] font-medium',
            'hover:bg-[var(--accent-teal)] disabled:opacity-50 disabled:cursor-not-allowed'
          )}
        >
          {isLoading && <Loader2 className="h-3 w-3 animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
