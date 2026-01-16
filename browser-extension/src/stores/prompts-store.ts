import { create } from 'zustand';
import { api, type CustomPrompt, type PromptsConfig } from '@/lib/api';

interface PromptsState {
  customPrompts: CustomPrompt[];
  disabledBuiltinIds: string[];
  isLoading: boolean;
  error: string | null;
  isLoaded: boolean;

  loadPromptsConfig: () => Promise<void>;
  addCustomPrompt: (name: string, prompt: string) => Promise<void>;
  updateCustomPrompt: (
    id: string,
    updates: { name?: string; prompt?: string; is_enabled?: boolean }
  ) => Promise<void>;
  deleteCustomPrompt: (id: string) => Promise<void>;
  toggleBuiltinPrompt: (builtinId: string, isEnabled: boolean) => Promise<void>;
  isBuiltinEnabled: (builtinId: string) => boolean;
  reset: () => void;
}

export const usePromptsStore = create<PromptsState>()((set, get) => ({
  customPrompts: [],
  disabledBuiltinIds: [],
  isLoading: false,
  error: null,
  isLoaded: false,

  loadPromptsConfig: async () => {
    if (get().isLoading) return;

    set({ isLoading: true, error: null });
    try {
      const config: PromptsConfig = await api.getPromptsConfig();
      set({
        customPrompts: config.custom_prompts,
        disabledBuiltinIds: config.disabled_builtin_ids,
        isLoading: false,
        isLoaded: true,
      });
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : 'Failed to load prompts',
        isLoading: false,
      });
    }
  },

  addCustomPrompt: async (name, prompt) => {
    set({ isLoading: true, error: null });
    try {
      const newPrompt = await api.createCustomPrompt({ name, prompt });
      set((state) => ({
        customPrompts: [newPrompt, ...state.customPrompts],
        isLoading: false,
      }));
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : 'Failed to create prompt',
        isLoading: false,
      });
      throw e;
    }
  },

  updateCustomPrompt: async (id, updates) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await api.updateCustomPrompt(id, updates);
      set((state) => ({
        customPrompts: state.customPrompts.map((p) => (p.id === id ? updated : p)),
        isLoading: false,
      }));
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : 'Failed to update prompt',
        isLoading: false,
      });
      throw e;
    }
  },

  deleteCustomPrompt: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await api.deleteCustomPrompt(id);
      set((state) => ({
        customPrompts: state.customPrompts.filter((p) => p.id !== id),
        isLoading: false,
      }));
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : 'Failed to delete prompt',
        isLoading: false,
      });
      throw e;
    }
  },

  toggleBuiltinPrompt: async (builtinId, isEnabled) => {
    // Optimistic update
    set((state) => ({
      disabledBuiltinIds: isEnabled
        ? state.disabledBuiltinIds.filter((id) => id !== builtinId)
        : [...state.disabledBuiltinIds, builtinId],
    }));

    try {
      await api.toggleBuiltinPrompt(builtinId, isEnabled);
    } catch (e) {
      // Revert on error
      set((state) => ({
        disabledBuiltinIds: isEnabled
          ? [...state.disabledBuiltinIds, builtinId]
          : state.disabledBuiltinIds.filter((id) => id !== builtinId),
        error: e instanceof Error ? e.message : 'Failed to toggle prompt',
      }));
    }
  },

  isBuiltinEnabled: (builtinId) => {
    return !get().disabledBuiltinIds.includes(builtinId);
  },

  reset: () => {
    set({
      customPrompts: [],
      disabledBuiltinIds: [],
      isLoading: false,
      error: null,
      isLoaded: false,
    });
  },
}));
