import { create } from 'zustand';

interface ShortcutsState {
  isHelpOpen: boolean;
  openHelp: () => void;
  closeHelp: () => void;
  toggleHelp: () => void;
}

export const useShortcutsStore = create<ShortcutsState>()((set) => ({
  isHelpOpen: false,
  openHelp: () => set({ isHelpOpen: true }),
  closeHelp: () => set({ isHelpOpen: false }),
  toggleHelp: () => set((state) => ({ isHelpOpen: !state.isHelpOpen })),
}));

export interface ShortcutDefinition {
  id: string;
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  description: string;
  category: 'navigation' | 'actions' | 'chat' | 'other';
}

export const SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  // Navigation
  {
    id: 'command-palette',
    key: 'k',
    ctrl: true,
    description: 'Open command palette',
    category: 'navigation',
  },
  {
    id: 'focus-input',
    key: '/',
    description: 'Focus chat input with /',
    category: 'navigation',
  },
  {
    id: 'settings',
    key: ',',
    ctrl: true,
    description: 'Open settings',
    category: 'navigation',
  },
  {
    id: 'shortcuts-help',
    key: '?',
    ctrl: true,
    description: 'Show keyboard shortcuts',
    category: 'navigation',
  },

  // Actions
  {
    id: 'new-conversation',
    key: 'n',
    ctrl: true,
    description: 'New conversation',
    category: 'actions',
  },
  {
    id: 'export',
    key: 'e',
    ctrl: true,
    description: 'Export results',
    category: 'actions',
  },
  {
    id: 'copy-last',
    key: 'c',
    ctrl: true,
    shift: true,
    description: 'Copy last response',
    category: 'actions',
  },

  // Chat
  {
    id: 'clear-input',
    key: 'l',
    ctrl: true,
    description: 'Clear chat input',
    category: 'chat',
  },

  // Other
  {
    id: 'escape',
    key: 'escape',
    description: 'Close modal/panel',
    category: 'other',
  },
];

/**
 * Get shortcuts grouped by category for display.
 */
export function getShortcutsByCategory(): Record<string, ShortcutDefinition[]> {
  const grouped: Record<string, ShortcutDefinition[]> = {};

  for (const shortcut of SHORTCUT_DEFINITIONS) {
    if (!grouped[shortcut.category]) {
      grouped[shortcut.category] = [];
    }
    grouped[shortcut.category].push(shortcut);
  }

  return grouped;
}

/**
 * Category display names.
 */
export const CATEGORY_NAMES: Record<string, string> = {
  navigation: 'Navigation',
  actions: 'Actions',
  chat: 'Chat',
  other: 'Other',
};
