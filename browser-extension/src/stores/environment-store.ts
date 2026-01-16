import { create } from 'zustand';
import { api } from '@/lib/api';

interface EnvironmentState {
  environmentsByProject: Record<string, string[]>;
  environments: string[];
  selected: string[];
  loading: boolean;
  cached: boolean;
  error: string | null;

  currentProjectId: string | null;
  setCurrentProject: (projectId: string | null) => void;
  loadEnvironmentsFromProject: (
    projectId: string,
    environments: Array<{ environment_name: string; is_default: boolean }>
  ) => void;
  syncEnvironments: (projectId: string) => Promise<void>;
  setEnvironments: (environments: string[], cached: boolean) => void;
  setSelected: (selected: string[]) => void;
  toggleEnvironment: (env: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useEnvironmentStore = create<EnvironmentState>()((set, get) => ({
  environmentsByProject: {},
  environments: [],
  selected: [],
  loading: false,
  cached: false,
  error: null,
  currentProjectId: null,

  setCurrentProject: (projectId) => {
    if (projectId === get().currentProjectId) return;

    set({
      currentProjectId: projectId,
    });
  },

  loadEnvironmentsFromProject: (projectId, environments) => {
    const envNames = environments.map((e) => e.environment_name);
    // Always use is_default from project as source of truth
    const defaultEnvs = environments.filter((e) => e.is_default).map((e) => e.environment_name);

    const selected =
      defaultEnvs.length > 0 ? defaultEnvs : envNames.length > 0 ? [envNames[0]] : [];

    set((state) => ({
      environmentsByProject: {
        ...state.environmentsByProject,
        [projectId]: envNames,
      },
      environments: envNames,
      selected,
      loading: false,
      cached: true,
      error: null,
    }));
  },

  syncEnvironments: async (projectId) => {
    set({ loading: true, error: null });

    try {
      const environments = await api.syncProjectEnvironments(projectId);
      const envNames = environments.map((e) => e.environment_name);
      const defaultEnvs = environments.filter((e) => e.is_default).map((e) => e.environment_name);

      set((state) => ({
        environmentsByProject: {
          ...state.environmentsByProject,
          [projectId]: envNames,
        },
        environments: envNames,
        selected: defaultEnvs.length > 0 ? defaultEnvs : state.selected,
        loading: false,
        cached: true,
      }));
    } catch (e) {
      console.error('Failed to sync environments:', e);
      set({
        loading: false,
        error: e instanceof Error ? e.message : 'Failed to sync environments',
      });
    }
  },

  // Legacy setEnvironments for WebSocket updates
  setEnvironments: (environments, cached) =>
    set({ environments, cached, loading: false, error: null }),

  setSelected: (selected) => {
    set({ selected });
  },

  toggleEnvironment: (env) => {
    const state = get();
    const newSelected = state.selected.includes(env)
      ? state.selected.filter((e) => e !== env)
      : [...state.selected, env];

    // Ensure at least one is selected
    const selected = newSelected.length > 0 ? newSelected : state.selected;
    set({ selected });
  },

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error, loading: false }),

  reset: () =>
    set({
      environmentsByProject: {},
      environments: [],
      selected: [],
      cached: false,
      loading: false,
      error: null,
      currentProjectId: null,
    }),
}));
