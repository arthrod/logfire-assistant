import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FolderKanban,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Plus,
  Save,
  Sun,
  Terminal,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, type UserSettings } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useProjectsStore } from '@/stores/projects-store';
import { useSettingsStore } from '@/stores/settings-store';
import type { FontFamily } from '@/types';
import type { Project, ProjectUpdate } from '@/types/project';
import { AddProjectModal } from './AddProjectModal';
import { ConfirmModal } from './ConfirmModal';
import { EditProjectModal } from './EditProjectModal';
import { ProjectCard } from './ProjectCard';
import { PromptsSettings } from './PromptsSettings';

// Font options
const FONT_FAMILIES: { value: FontFamily; label: string }[] = [
  { value: 'system', label: 'System Default' },
  { value: 'inter', label: 'Inter' },
  { value: 'roboto', label: 'Roboto' },
  { value: 'georgia', label: 'Georgia' },
  { value: 'merriweather', label: 'Merriweather' },
];

type SettingsTab = 'projects' | 'prompts' | 'services' | 'customization' | 'profile';

interface SettingsPanelProps {
  onClose: () => void;
}

export function SettingsPanel({ onClose }: SettingsPanelProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('projects');
  const { isAuthenticated, user, logout, theme, setTheme, appearance, setFontFamily } =
    useSettingsStore();

  const { projects, syncing, setProjects, addProject, updateProject, removeProject, setSyncing } =
    useProjectsStore();

  const [localOpenAIKey, setLocalOpenAIKey] = useState('');
  const [localOpenRouterKey, setLocalOpenRouterKey] = useState('');
  const [localGatewayKey, setLocalGatewayKey] = useState('');
  const [localCustomInstructions, setLocalCustomInstructions] = useState('');
  const [customInstructionsModified, setCustomInstructionsModified] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverSettings, setServerSettings] = useState<UserSettings | null>(null);
  const [showAddProject, setShowAddProject] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [projectPage, setProjectPage] = useState(0);

  // Pagination for projects
  const PROJECTS_PER_PAGE = 3;
  const totalPages = Math.ceil(projects.length / PROJECTS_PER_PAGE);
  const paginatedProjects = projects.slice(
    projectPage * PROJECTS_PER_PAGE,
    (projectPage + 1) * PROJECTS_PER_PAGE
  );

  // Load settings and projects from server on mount
  useEffect(() => {
    if (isAuthenticated) {
      api
        .getUserSettings()
        .then((settings) => {
          setServerSettings(settings);
          // Initialize custom instructions from server
          setLocalCustomInstructions(settings.custom_instructions || '');
          setCustomInstructionsModified(false);
        })
        .catch((e) => console.error('Failed to load settings:', e));

      api
        .listProjects()
        .then(({ items }) => setProjects(items))
        .catch((e) => console.error('Failed to load projects:', e));
    }
  }, [isAuthenticated, setProjects]);

  const handleAddProject = async (data: { token: string; region: 'us' | 'eu' }) => {
    const project = await api.createProject({
      logfire_read_token: data.token,
      logfire_data_region: data.region,
    });
    addProject(project);
  };

  const handleSyncProject = async (projectId: string) => {
    setSyncing(projectId);
    try {
      const environments = await api.syncProjectEnvironments(projectId);
      updateProject(projectId, { environments });
    } catch (e) {
      console.error('Failed to sync project:', e);
    } finally {
      setSyncing(null);
    }
  };

  const handleDeleteProject = async (project: Project) => {
    setDeletingProject(project);
  };

  const confirmDeleteProject = async () => {
    if (!deletingProject) return;
    try {
      await api.deleteProject(deletingProject.id);
      removeProject(deletingProject.id);
    } catch (e) {
      console.error('Failed to delete project:', e);
    } finally {
      setDeletingProject(null);
    }
  };

  const handleSetDefault = async (projectId: string) => {
    try {
      const updated = await api.updateProject(projectId, { is_default: true });
      // Update all projects to reflect new default
      setProjects(
        projects.map((p) => (p.id === projectId ? updated : { ...p, is_default: false }))
      );
    } catch (e) {
      console.error('Failed to set default project:', e);
    }
  };

  const handleEditProject = async (projectId: string, data: ProjectUpdate) => {
    const updated = await api.updateProject(projectId, data);
    updateProject(projectId, updated);
  };

  const handleUpdateDefaultEnvs = async (projectId: string, envNames: string[]) => {
    const updatedEnvs = await api.updateProjectDefaultEnvironments(projectId, envNames);
    updateProject(projectId, { environments: updatedEnvs });
  };

  const handleSave = async () => {
    const hasApiKeyChanges = localOpenAIKey || localOpenRouterKey || localGatewayKey;
    const hasCustomInstructionsChanges = customInstructionsModified;

    if (!hasApiKeyChanges && !hasCustomInstructionsChanges) return;

    setSaving(true);
    setError(null);

    try {
      const updateData: {
        openai_api_key?: string;
        openrouter_api_key?: string;
        pydantic_ai_gateway_key?: string;
        custom_instructions?: string | null;
      } = {};
      if (localOpenAIKey) updateData.openai_api_key = localOpenAIKey;
      if (localOpenRouterKey) updateData.openrouter_api_key = localOpenRouterKey;
      if (localGatewayKey) updateData.pydantic_ai_gateway_key = localGatewayKey;
      if (hasCustomInstructionsChanges) {
        updateData.custom_instructions = localCustomInstructions || null;
      }

      const updated = await api.updateUserSettings(updateData);
      setServerSettings(updated);
      setLocalOpenAIKey('');
      setLocalOpenRouterKey('');
      setLocalGatewayKey('');
      setCustomInstructionsModified(false);

      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    onClose();
  };

  // Check if there are unsaved changes that need the save button
  const showSaveButton =
    (activeTab === 'services' && (localOpenAIKey || localOpenRouterKey || localGatewayKey)) ||
    (activeTab === 'customization' && customInstructionsModified);

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'projects', label: 'Projects', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'prompts', label: 'Prompts', icon: <Terminal className="h-4 w-4" /> },
    { id: 'services', label: 'Services', icon: <Cpu className="h-4 w-4" /> },
    { id: 'customization', label: 'Customize', icon: <Palette className="h-4 w-4" /> },
    { id: 'profile', label: 'Profile', icon: <User className="h-4 w-4" /> },
  ];

  const renderProjectsTab = () => (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-[var(--text-primary)]">Logfire Projects</h3>
        <button
          onClick={() => setShowAddProject(true)}
          className="flex items-center gap-1 text-xs text-[var(--accent-cyan)] hover:underline"
        >
          <Plus className="h-3 w-3" />
          Add Project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-6 rounded-lg border border-dashed border-[var(--border-default)] text-sm text-[var(--text-muted)]">
          No projects yet. Add one to get started.
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {paginatedProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                isSyncing={syncing === project.id}
                onSync={() => handleSyncProject(project.id)}
                onEdit={() => setEditingProject(project)}
                onDelete={() => handleDeleteProject(project)}
                onSetDefault={() => handleSetDefault(project.id)}
                onUpdateDefaultEnvs={(envNames) => handleUpdateDefaultEnvs(project.id, envNames)}
              />
            ))}
          </div>

          {/* Pagination controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-3 text-xs">
              <button
                onClick={() => setProjectPage((p) => Math.max(0, p - 1))}
                disabled={projectPage === 0}
                className={cn(
                  'flex items-center gap-1 px-2 py-1 rounded',
                  'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
                  'disabled:opacity-50 disabled:cursor-not-allowed'
                )}
              >
                <ChevronLeft className="h-3 w-3" />
                Prev
              </button>
              <span className="text-[var(--text-muted)]">
                {projectPage + 1} / {totalPages}
              </span>
              <button
                onClick={() => setProjectPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={projectPage >= totalPages - 1}
                className={cn(
                  'flex items-center gap-1 px-2 py-1 rounded',
                  'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
                  'disabled:opacity-50 disabled:cursor-not-allowed'
                )}
              >
                Next
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );

  const renderServicesTab = () => (
    <div>
      <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">LLM API Keys</h3>
      <p className="text-xs text-[var(--text-muted)] mb-4">
        Configure API keys for different AI model providers.
      </p>

      {/* OpenAI API Key */}
      <div className="mb-4">
        <label className="mb-1.5 flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          OpenAI API Key
          {serverSettings?.has_openai_key && (
            <span className="flex items-center gap-1 text-[var(--accent-green)]">
              <CheckCircle className="h-3 w-3" />
              <span className="text-2xs">{serverSettings.openai_key_preview}</span>
            </span>
          )}
        </label>
        <input
          type="password"
          value={localOpenAIKey}
          onChange={(e) => setLocalOpenAIKey(e.target.value)}
          className={cn(
            'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm font-mono text-[var(--text-primary)]',
            'focus:border-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)]/20'
          )}
          placeholder={serverSettings?.has_openai_key ? 'Enter new key to replace' : 'sk-...'}
        />
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          For GPT models (GPT-5.2, GPT-5 Mini, GPT-4.1)
        </p>
      </div>

      {/* OpenRouter API Key */}
      <div className="mb-4">
        <label className="mb-1.5 flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          OpenRouter API Key
          {serverSettings?.has_openrouter_key && (
            <span className="flex items-center gap-1 text-[var(--accent-green)]">
              <CheckCircle className="h-3 w-3" />
              <span className="text-2xs">{serverSettings.openrouter_key_preview}</span>
            </span>
          )}
        </label>
        <input
          type="password"
          value={localOpenRouterKey}
          onChange={(e) => setLocalOpenRouterKey(e.target.value)}
          className={cn(
            'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm font-mono text-[var(--text-primary)]',
            'focus:border-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)]/20'
          )}
          placeholder={
            serverSettings?.has_openrouter_key ? 'Enter new key to replace' : 'sk-or-...'
          }
        />
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          For Claude, Gemini, Grok and other models via OpenRouter
        </p>
      </div>

      {/* Pydantic AI Gateway API Key */}
      <div>
        <label className="mb-1.5 flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          Pydantic AI Gateway API Key
          {serverSettings?.has_pydantic_ai_gateway_key && (
            <span className="flex items-center gap-1 text-[var(--accent-green)]">
              <CheckCircle className="h-3 w-3" />
              <span className="text-2xs">{serverSettings.pydantic_ai_gateway_key_preview}</span>
            </span>
          )}
        </label>
        <input
          type="password"
          value={localGatewayKey}
          onChange={(e) => setLocalGatewayKey(e.target.value)}
          className={cn(
            'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm font-mono text-[var(--text-primary)]',
            'focus:border-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)]/20'
          )}
          placeholder={
            serverSettings?.has_pydantic_ai_gateway_key ? 'Enter new key to replace' : 'paig_...'
          }
        />
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Single key for multiple providers via Pydantic AI Gateway
        </p>
      </div>
    </div>
  );

  const renderCustomizationTab = () => (
    <div>
      {/* Appearance Section */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">Appearance</h3>

        {/* Theme */}
        <div className="mb-3">
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Theme
          </label>
          <div className="flex gap-1.5">
            <button
              onClick={() => setTheme('system')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors',
                theme === 'system'
                  ? 'bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] font-medium'
                  : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              System
            </button>
            <button
              onClick={() => setTheme('dark')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors',
                theme === 'dark'
                  ? 'bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] font-medium'
                  : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
              )}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
            <button
              onClick={() => setTheme('light')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors',
                theme === 'light'
                  ? 'bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] font-medium'
                  : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
          </div>
        </div>

        {/* Font Family */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Font
          </label>
          <select
            value={appearance.fontFamily}
            onChange={(e) => setFontFamily(e.target.value as FontFamily)}
            className={cn(
              'w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]',
              'focus:border-[var(--accent-cyan)] focus:outline-none',
              'cursor-pointer'
            )}
          >
            {FONT_FAMILIES.map((font) => (
              <option key={font.value} value={font.value}>
                {font.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Custom Instructions Section */}
      <div>
        <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">Custom Instructions</h3>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Personal instructions for the AI assistant
          </label>
          <textarea
            value={localCustomInstructions}
            onChange={(e) => {
              const value = e.target.value.slice(0, 500);
              setLocalCustomInstructions(value);
              setCustomInstructionsModified(value !== (serverSettings?.custom_instructions || ''));
            }}
            className={cn(
              'w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]',
              'focus:border-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)]/20',
              'resize-none min-h-[100px]'
            )}
            placeholder="Add custom instructions for the AI assistant. These will be included in every conversation..."
            maxLength={500}
          />
          <div className="mt-1 flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>These instructions are added to the system prompt</span>
            <span
              className={cn(
                localCustomInstructions.length >= 450 && 'text-[var(--accent-yellow)]',
                localCustomInstructions.length >= 500 && 'text-[var(--accent-red)]'
              )}
            >
              {localCustomInstructions.length}/500
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderProfileTab = () => (
    <div>
      <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">Account</h3>

      {isAuthenticated && user && (
        <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] p-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)]">
              <User className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                {user.name || 'User'}
              </div>
              <div className="text-xs text-[var(--text-muted)]">{user.email}</div>
            </div>
          </div>
        </div>
      )}

      <button
        onClick={handleLogout}
        className={cn(
          'flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5',
          'border border-[var(--accent-red)]/30 text-[var(--accent-red)]',
          'hover:bg-[var(--accent-red)]/10 transition-colors'
        )}
      >
        <LogOut className="h-4 w-4" />
        <span>Sign Out</span>
      </button>
    </div>
  );

  const renderPromptsTab = () => <PromptsSettings />;

  const renderTabContent = () => {
    switch (activeTab) {
      case 'projects':
        return renderProjectsTab();
      case 'prompts':
        return renderPromptsTab();
      case 'services':
        return renderServicesTab();
      case 'customization':
        return renderCustomizationTab();
      case 'profile':
        return renderProfileTab();
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-primary)]">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2">
        <button
          onClick={onClose}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded',
            'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          )}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-medium text-[var(--text-primary)]">Settings</span>
      </div>

      {/* Tab Navigation */}
      <div className="flex border-b border-[var(--border-default)] bg-[var(--bg-secondary)]">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 px-2 py-2.5 text-xs transition-colors',
              activeTab === tab.id
                ? 'border-b-2 border-[var(--accent-cyan)] text-[var(--accent-cyan)] font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            )}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">{renderTabContent()}</div>

      {/* Sticky Footer - only show when there are changes to save */}
      {showSaveButton && (
        <div className="shrink-0 border-t border-[var(--border-default)] bg-[var(--bg-secondary)] p-4">
          {/* Error message */}
          {error && (
            <div className="mb-3 flex items-center gap-2 rounded-lg bg-[var(--accent-red)]/10 px-3 py-2 text-sm text-[var(--accent-red)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={saving}
            className={cn(
              'flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5',
              'font-medium transition-colors',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              saved
                ? 'bg-[var(--accent-green)] text-[var(--bg-primary)]'
                : 'bg-[var(--accent-cyan)] text-[var(--bg-primary)] hover:bg-[var(--accent-teal)]'
            )}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{saved ? 'Saved!' : saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      )}

      {/* Add Project Modal */}
      <AddProjectModal
        isOpen={showAddProject}
        onClose={() => setShowAddProject(false)}
        onSubmit={handleAddProject}
      />

      {/* Edit Project Modal */}
      <EditProjectModal
        isOpen={editingProject !== null}
        project={editingProject}
        onClose={() => setEditingProject(null)}
        onSubmit={handleEditProject}
      />

      {/* Delete Project Confirmation */}
      <ConfirmModal
        isOpen={deletingProject !== null}
        title="Delete Project"
        message={`Are you sure you want to delete "${deletingProject?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={confirmDeleteProject}
        onCancel={() => setDeletingProject(null)}
      />
    </div>
  );
}
