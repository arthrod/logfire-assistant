import { useCallback, useEffect, useMemo, useState } from 'react';
import { type Shortcut, useKeyboardShortcuts } from '@/hooks/use-keyboard-shortcuts';
import { useChatStore } from '@/stores/chat-store';
import { useContextStore } from '@/stores/context-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useShortcutsStore } from '@/stores/shortcuts-store';
import type { LogfireContext } from '@/types';
import { ChatContainer } from './components/ChatContainer';
import { ContextBar } from './components/ContextBar';
import { ConversationList } from './components/ConversationList';
import { Header } from './components/Header';
import { LoginPanel } from './components/LoginPanel';
import { RegisterPanel } from './components/RegisterPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { ShortcutsHelpModal } from './components/ShortcutsHelpModal';

type AuthView = 'login' | 'register';
type SidePanel = 'none' | 'settings' | 'conversations';

export default function App() {
  const [sidePanel, setSidePanel] = useState<SidePanel>('none');
  const [authView, setAuthView] = useState<AuthView>('login');
  const { setContext, setTabId } = useContextStore();
  const { isAuthenticated, resolvedTheme, appearance } = useSettingsStore();
  const { toggleHelp, closeHelp, isHelpOpen } = useShortcutsStore();
  const { clearMessages } = useChatStore();

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

  // Apply font family setting to document
  useEffect(() => {
    const root = document.documentElement;

    // Map font family to CSS variable
    const fontFamilyMap: Record<string, string> = {
      inter: 'var(--font-inter)',
      system: 'var(--font-system)',
      roboto: 'var(--font-roboto)',
      georgia: 'var(--font-georgia)',
      merriweather: 'var(--font-merriweather)',
    };

    // Apply font family as CSS variable
    root.style.setProperty(
      '--font-family',
      fontFamilyMap[appearance.fontFamily] || fontFamilyMap.system
    );
  }, [appearance.fontFamily]);

  // Focus chat input and optionally insert text
  const focusChatInput = useCallback((insertText?: string) => {
    const textarea = document.querySelector(
      '.chat-input-container textarea, [data-chat-input] textarea, textarea'
    ) as HTMLTextAreaElement | null;

    if (textarea) {
      textarea.focus();
      if (insertText) {
        // Set value and trigger input event for React
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype,
          'value'
        )?.set;
        if (nativeInputValueSetter) {
          nativeInputValueSetter.call(textarea, insertText);
          textarea.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    }
  }, []);

  // Copy last assistant message to clipboard
  const copyLastResponse = useCallback(() => {
    const messages = useChatStore.getState().messages;
    const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
    if (lastAssistant?.content) {
      navigator.clipboard.writeText(lastAssistant.content);
    }
  }, []);

  // Define keyboard shortcuts
  const shortcuts = useMemo<Shortcut[]>(
    () => [
      // Navigation
      {
        key: '/',
        description: 'Focus input with /',
        context: 'global',
        action: () => {
          if (sidePanel === 'none') {
            focusChatInput('/');
          }
        },
      },
      {
        key: 'k',
        ctrl: true,
        description: 'Command palette',
        context: 'global',
        action: () => {
          // For now, open shortcuts help. Later: command palette
          toggleHelp();
        },
      },
      {
        key: ',',
        ctrl: true,
        description: 'Open settings',
        context: 'global',
        action: () => setSidePanel((p) => (p === 'settings' ? 'none' : 'settings')),
      },
      {
        key: '?',
        ctrl: true,
        description: 'Show keyboard shortcuts',
        context: 'global',
        action: toggleHelp,
      },
      // Actions
      {
        key: 'n',
        ctrl: true,
        description: 'New conversation',
        context: 'global',
        action: () => {
          clearMessages();
          setSidePanel('none');
        },
      },
      {
        key: 'c',
        ctrl: true,
        shift: true,
        description: 'Copy last response',
        context: 'global',
        action: copyLastResponse,
      },
      // Other
      {
        key: 'escape',
        description: 'Close modal/panel',
        action: () => {
          if (isHelpOpen) {
            closeHelp();
          } else if (sidePanel !== 'none') {
            setSidePanel('none');
          }
        },
      },
    ],
    [sidePanel, focusChatInput, toggleHelp, clearMessages, copyLastResponse, isHelpOpen, closeHelp]
  );

  // Register keyboard shortcuts
  useKeyboardShortcuts(shortcuts, { enabled: isAuthenticated });

  // Listen for context updates from background script
  useEffect(() => {
    const handleMessage = (message: { type: string; tabId?: number; context?: LogfireContext }) => {
      if (message.type === 'CONTEXT_UPDATED' && message.context) {
        setContext(message.context);
        if (message.tabId) {
          setTabId(message.tabId);
        }
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);

    // Get initial context
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const tabId = tabs[0]?.id;
      if (tabId) {
        setTabId(tabId);
        const result = await chrome.storage.local.get([`context_${tabId}`]);
        if (result[`context_${tabId}`]) {
          setContext(result[`context_${tabId}`]);
        }
      }
    });

    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, [setContext, setTabId]);

  const togglePanel = (panel: SidePanel) => {
    setSidePanel((current) => (current === panel ? 'none' : panel));
  };

  // Show login/register panel if not authenticated
  if (!isAuthenticated) {
    const renderAuthPanel = () => {
      if (sidePanel === 'settings') {
        return <SettingsPanel onClose={() => setSidePanel('none')} />;
      }
      if (authView === 'register') {
        return <RegisterPanel onSwitchToLogin={() => setAuthView('login')} />;
      }
      return <LoginPanel onSwitchToRegister={() => setAuthView('register')} />;
    };

    return (
      <div className="flex h-full flex-col bg-[var(--bg-primary)]">
        <Header
          onSettingsClick={() => togglePanel('settings')}
          onConversationsClick={() => togglePanel('conversations')}
        />
        {renderAuthPanel()}
        <ShortcutsHelpModal />
      </div>
    );
  }

  const renderMainContent = () => {
    switch (sidePanel) {
      case 'settings':
        return <SettingsPanel onClose={() => setSidePanel('none')} />;
      case 'conversations':
        return <ConversationList onClose={() => setSidePanel('none')} />;
      default:
        return <ChatContainer />;
    }
  };

  return (
    <div className="flex h-full flex-col bg-[var(--bg-primary)]">
      <Header
        onSettingsClick={() => togglePanel('settings')}
        onConversationsClick={() => togglePanel('conversations')}
      />
      <ContextBar />
      {renderMainContent()}
      <ShortcutsHelpModal />
    </div>
  );
}
