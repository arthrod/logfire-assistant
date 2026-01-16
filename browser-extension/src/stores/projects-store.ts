import { create } from 'zustand';
import type { Project } from '@/types/project';

// Sync projects to chrome.storage for content script access
function syncProjectsToStorage(projects: Project[]) {
  // Store simplified project info for content script matching
  const projectsForStorage = projects.map((p) => ({
    id: p.id,
    name: p.name,
    logfire_organization: p.logfire_organization,
    logfire_data_region: p.logfire_data_region,
  }));
  chrome.storage.local.set({ pydra_projects: projectsForStorage });
}

interface ProjectsState {
  projects: Project[];
  loading: boolean;
  syncing: string | null; // project id being synced
  error: string | null;
  currentProjectId: string | null; // Currently selected project for chat
  userOverrideProject: boolean; // True if user manually changed project (don't auto-select)

  // Actions
  setProjects: (projects: Project[]) => void;
  addProject: (project: Project) => void;
  updateProject: (id: string, updates: Partial<Project>) => void;
  removeProject: (id: string) => void;
  setLoading: (loading: boolean) => void;
  setSyncing: (projectId: string | null) => void;
  setError: (error: string | null) => void;
  setCurrentProject: (projectId: string | null, userOverride?: boolean) => void;
  resetUserOverride: () => void; // Reset when starting new conversation

  // Computed
  getDefaultProject: () => Project | undefined;
  getCurrentProject: () => Project | undefined;
}

export const useProjectsStore = create<ProjectsState>((set, get) => ({
  projects: [],
  loading: false,
  syncing: null,
  error: null,
  currentProjectId: null,
  userOverrideProject: false,

  setProjects: (projects) => {
    syncProjectsToStorage(projects);
    set({ projects, loading: false });
  },

  addProject: (project) =>
    set((state) => {
      const newProjects = [...state.projects, project];
      syncProjectsToStorage(newProjects);
      return { projects: newProjects };
    }),

  updateProject: (id, updates) =>
    set((state) => {
      const newProjects = state.projects.map((p) => (p.id === id ? { ...p, ...updates } : p));
      syncProjectsToStorage(newProjects);
      return { projects: newProjects };
    }),

  removeProject: (id) =>
    set((state) => {
      const newProjects = state.projects.filter((p) => p.id !== id);
      syncProjectsToStorage(newProjects);
      return {
        projects: newProjects,
        // If current project was removed, reset to default and clear override
        currentProjectId: state.currentProjectId === id ? null : state.currentProjectId,
        userOverrideProject: state.currentProjectId === id ? false : state.userOverrideProject,
      };
    }),

  setLoading: (loading) => set({ loading }),
  setSyncing: (syncing) => set({ syncing }),
  setError: (error) => set({ error }),
  setCurrentProject: (projectId, userOverride = false) =>
    set({ currentProjectId: projectId, userOverrideProject: userOverride }),
  resetUserOverride: () => set({ userOverrideProject: false }),

  // Computed getters
  getDefaultProject: () => {
    const { projects } = get();
    return projects.find((p) => p.is_default);
  },

  getCurrentProject: () => {
    const { projects, currentProjectId } = get();
    if (currentProjectId) {
      return projects.find((p) => p.id === currentProjectId);
    }
    // Fall back to default project
    return projects.find((p) => p.is_default);
  },
}));
