import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_BACKEND_URL } from '@/lib/constants';
import type { AppearanceSettings, AuthState, ExtensionSettings, FontFamily } from '@/types';

// Default appearance settings
const DEFAULT_APPEARANCE: AppearanceSettings = {
  fontFamily: 'system',
};

interface SettingsState extends ExtensionSettings, AuthState {
  // Computed theme (actual value based on system preference)
  resolvedTheme: 'light' | 'dark';
  // Actions
  setBackendUrl: (url: string) => void;
  setAuthToken: (token: string | undefined) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setUser: (user: AuthState['user']) => void;
  logout: () => void;
  // Utility to get resolved theme
  getResolvedTheme: () => 'light' | 'dark';
  // Appearance actions
  setFontFamily: (font: FontFamily) => void;
}

// Helper to detect system preference
const getSystemTheme = (): 'light' | 'dark' => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark'; // Default to dark if can't detect
};

// Helper to resolve theme based on setting
const resolveTheme = (theme: 'light' | 'dark' | 'system'): 'light' | 'dark' => {
  if (theme === 'system') {
    return getSystemTheme();
  }
  return theme;
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      // Default settings
      backendUrl: DEFAULT_BACKEND_URL,
      authToken: undefined,
      theme: 'system',
      resolvedTheme: getSystemTheme(),
      appearance: DEFAULT_APPEARANCE,

      // Auth state
      isAuthenticated: false,
      user: undefined,
      token: undefined,

      // Actions
      setBackendUrl: (url) => set({ backendUrl: url }),

      setAuthToken: (token) =>
        set({
          authToken: token,
          token: token,
          isAuthenticated: !!token,
        }),

      setTheme: (theme) =>
        set({
          theme,
          resolvedTheme: resolveTheme(theme),
        }),

      setUser: (user) =>
        set({
          user,
          isAuthenticated: !!user,
        }),

      logout: () =>
        set({
          authToken: undefined,
          token: undefined,
          user: undefined,
          isAuthenticated: false,
        }),

      getResolvedTheme: () => {
        const state = get();
        return resolveTheme(state.theme);
      },

      // Appearance actions
      setFontFamily: (fontFamily) =>
        set((state) => ({
          appearance: { ...state.appearance, fontFamily },
        })),
    }),
    {
      name: 'pydra-settings',
      // Use chrome.storage instead of localStorage
      storage: {
        getItem: async (name) => {
          const result = await chrome.storage.local.get([name]);
          return result[name] ?? null;
        },
        setItem: async (name, value) => {
          await chrome.storage.local.set({ [name]: value });
        },
        removeItem: async (name) => {
          await chrome.storage.local.remove([name]);
        },
      },
      // Re-resolve theme and ensure appearance settings exist on rehydrate
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.resolvedTheme = resolveTheme(state.theme);
          // Migrate: ensure appearance settings exist for users upgrading
          if (!state.appearance) {
            state.appearance = DEFAULT_APPEARANCE;
          }
        }
      },
    }
  )
);

// Listen for system theme changes
if (typeof window !== 'undefined' && window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    const state = useSettingsStore.getState();
    if (state.theme === 'system') {
      useSettingsStore.setState({ resolvedTheme: e.matches ? 'dark' : 'light' });
    }
  });
}
