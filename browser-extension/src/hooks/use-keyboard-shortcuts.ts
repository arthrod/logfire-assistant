import { useCallback, useEffect, useRef } from 'react';

export interface Shortcut {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  action: () => void;
  description: string;
  context?: 'global' | 'input' | 'modal';
  enabled?: boolean;
}

interface UseKeyboardShortcutsOptions {
  enabled?: boolean;
  preventDefault?: boolean;
}

export function useKeyboardShortcuts(
  shortcuts: Shortcut[],
  options: UseKeyboardShortcutsOptions = {}
) {
  const { enabled = true, preventDefault = true } = options;
  const shortcutsRef = useRef(shortcuts);

  // Keep shortcuts ref updated
  useEffect(() => {
    shortcutsRef.current = shortcuts;
  }, [shortcuts]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabled) return;

      const target = event.target as HTMLElement;
      const isInputFocused =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      const isModalOpen = document.querySelector('[data-modal-open]') !== null;

      for (const shortcut of shortcutsRef.current) {
        // Skip disabled shortcuts
        if (shortcut.enabled === false) continue;

        // Check context
        if (shortcut.context === 'input' && !isInputFocused) continue;
        if (shortcut.context === 'modal' && !isModalOpen) continue;

        // For global shortcuts with Ctrl/Cmd, allow even in input
        // For global shortcuts without modifiers, skip if in input (except Escape)
        if (shortcut.context === 'global' && isInputFocused) {
          if (!shortcut.ctrl && shortcut.key !== 'escape') continue;
        }

        // Check key match - handle special case for "?" which needs shift
        const eventKey = event.key.toLowerCase();
        const shortcutKey = shortcut.key.toLowerCase();
        const keyMatch =
          eventKey === shortcutKey ||
          // Handle "?" key which is Shift+/ on most keyboards
          (shortcutKey === '?' && eventKey === '?');

        // Ctrl/Cmd match
        const hasCtrlOrMeta = event.ctrlKey || event.metaKey;
        const ctrlMatch = shortcut.ctrl ? hasCtrlOrMeta : !hasCtrlOrMeta;

        // Shift match - but ignore shift requirement for keys that naturally need shift (like "?")
        const needsShiftForKey = [
          '?',
          '!',
          '@',
          '#',
          '$',
          '%',
          '^',
          '&',
          '*',
          '(',
          ')',
          '_',
          '+',
          '{',
          '}',
          '|',
          ':',
          '"',
          '<',
          '>',
        ].includes(shortcut.key);
        const shiftMatch = shortcut.shift
          ? event.shiftKey
          : needsShiftForKey
            ? true
            : !event.shiftKey;

        const altMatch = shortcut.alt ? event.altKey : !event.altKey;

        if (keyMatch && ctrlMatch && shiftMatch && altMatch) {
          if (preventDefault) {
            event.preventDefault();
            event.stopPropagation();
          }
          shortcut.action();
          return;
        }
      }
    },
    [enabled, preventDefault]
  );

  useEffect(() => {
    // Use capture phase to intercept before browser handles it
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [handleKeyDown]);
}

export function formatShortcut(shortcut: Pick<Shortcut, 'key' | 'ctrl' | 'shift' | 'alt'>): string {
  const isMac = typeof navigator !== 'undefined' && navigator.platform.includes('Mac');
  const parts: string[] = [];

  if (shortcut.ctrl) {
    parts.push(isMac ? '⌘' : 'Ctrl');
  }
  if (shortcut.alt) {
    parts.push(isMac ? '⌥' : 'Alt');
  }
  if (shortcut.shift) {
    parts.push(isMac ? '⇧' : 'Shift');
  }

  // Format special keys
  let keyDisplay = shortcut.key.toUpperCase();
  if (shortcut.key === 'escape') keyDisplay = 'Esc';
  if (shortcut.key === 'enter') keyDisplay = '↵';
  if (shortcut.key === 'arrowup') keyDisplay = '↑';
  if (shortcut.key === 'arrowdown') keyDisplay = '↓';
  if (shortcut.key === '/') keyDisplay = '/';
  if (shortcut.key === ',') keyDisplay = ',';

  parts.push(keyDisplay);

  return isMac ? parts.join('') : parts.join('+');
}
