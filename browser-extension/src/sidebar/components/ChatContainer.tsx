import { useEffect, useRef, useState } from 'react';
import { useChat } from '@/hooks/use-chat';
import { api, type UserSettings } from '@/lib/api';
import { useContextStore } from '@/stores/context-store';
import { useProjectsStore } from '@/stores/projects-store';
import { useSettingsStore } from '@/stores/settings-store';
import { ChatInput } from './ChatInput';
import { ChatOptions } from './ChatOptions';
import { ConnectionStatus } from './ConnectionStatus';
import { EnvironmentSelector } from './EnvironmentSelector';
import type { AttachedFile } from './FileCarousel';
import { MessageList } from './MessageList';
import { ModelSelector } from './ModelSelector';
import { ProjectSelectModal } from './ProjectSelectModal';
import { ProjectSelector } from './ProjectSelector';
import { QuickActions } from './QuickActions';
import { SpanContextBanner } from './SpanContextBanner';
import { TodosWidget } from './TodosWidget';

export function ChatContainer() {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const {
    messages,
    isLoading,
    isConnected,
    isConnecting,
    error,
    sendMessage,
    reconnect,
    spanContexts,
    removeSpanContext,
    clearSpanContexts,
    currentTodos,
  } = useChat();
  const { context } = useContextStore();
  const { isAuthenticated } = useSettingsStore();
  const {
    projects,
    setProjects,
    setLoading: setProjectsLoading,
    getCurrentProject,
    setCurrentProject,
    userOverrideProject,
    resetUserOverride,
  } = useProjectsStore();

  const [showProjectModal, setShowProjectModal] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);

  const currentProject = getCurrentProject();

  // Load projects and user settings on mount
  useEffect(() => {
    if (isAuthenticated) {
      // Load projects if needed
      if (projects.length === 0) {
        setProjectsLoading(true);
        api
          .listProjects()
          .then(({ items }) => setProjects(items))
          .catch((e) => console.error('Failed to load projects:', e));
      }

      // Load user settings for API key availability
      api
        .getUserSettings()
        .then(setUserSettings)
        .catch((e) => console.error('Failed to load user settings:', e));
    }
  }, [isAuthenticated, projects.length, setProjects, setProjectsLoading]);

  // Auto-select project based on Logfire URL context (only if user hasn't manually overridden)
  useEffect(() => {
    // Don't auto-select if user manually chose a project
    if (userOverrideProject) return;
    if (!context?.project || projects.length === 0) return;

    // Find matching project by name and organization
    const matchingProject = projects.find((p) => {
      const nameMatch = p.name === context.project;
      // If stored org is null (old projects), only check name
      const orgMatch =
        p.logfire_organization === null || p.logfire_organization === context.organization;
      return nameMatch && orgMatch;
    });

    if (matchingProject && matchingProject.id !== currentProject?.id) {
      console.log('[Pydra] Auto-selecting project from URL:', matchingProject.name);
      setCurrentProject(matchingProject.id, false); // false = not user override
    }
  }, [
    context?.project,
    context?.organization,
    projects,
    currentProject?.id,
    setCurrentProject,
    userOverrideProject,
  ]);

  // Reset user override when starting a new conversation (messages cleared)
  useEffect(() => {
    if (messages.length === 0) {
      resetUserOverride();
    }
  }, [messages.length, resetUserOverride]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    console.log('[Pydra] ChatContainer messages count:', messages.length);
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Handle message sending with project selection
  const handleSendMessage = (content: string, attachments?: AttachedFile[]) => {
    // If no conversation yet and multiple projects without selection
    if (messages.length === 0 && projects.length > 1 && !currentProject) {
      setPendingMessage(content);
      setShowProjectModal(true);
      return;
    }
    sendMessage(content, attachments);
  };

  // Handle project selection from modal
  const handleProjectSelected = (_projectId: string) => {
    setShowProjectModal(false);
    // Send pending message if any
    if (pendingMessage) {
      // Small delay to ensure project is set
      setTimeout(() => {
        sendMessage(pendingMessage);
        setPendingMessage(null);
      }, 50);
    }
  };

  const handleQuickAction = (prompt: string) => {
    const finalPrompt = context?.traceId
      ? prompt.replace('the current trace', `trace ${context.traceId}`)
      : prompt;
    handleSendMessage(finalPrompt);
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-primary)]">
      {/* Project and Environment selectors */}
      <div className="flex items-center border-b border-[var(--border-default)] bg-[var(--bg-secondary)]">
        {projects.length > 0 && <ProjectSelector compact />}
        <div className="flex-1">
          <EnvironmentSelector />
        </div>
      </div>

      {/* Span context banner */}
      {spanContexts.length > 0 && (
        <SpanContextBanner
          spanContexts={spanContexts}
          onRemove={removeSpanContext}
          onClearAll={clearSpanContexts}
        />
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-4">
            <div className="mb-6 text-center">
              <div className="flex justify-center mb-4">
                <img src="/icons/icon-128.png" alt="Pydra" className="h-12 w-12" />
              </div>
              <h2 className="mb-1 text-base font-semibold text-[var(--text-primary)]">
                Welcome to LogFire
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Your AI assistant for debugging Logfire traces
              </p>
            </div>
            <QuickActions onAction={handleQuickAction} hasTraceId={!!context?.traceId} />
          </div>
        ) : (
          <MessageList messages={messages} />
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Error display */}
      {error && (
        <div className="mx-3 mb-2 rounded-lg bg-[var(--accent-red)]/10 border border-[var(--accent-red)]/20 px-3 py-2 text-xs text-[var(--accent-red)]">
          {error}
        </div>
      )}

      {/* Sticky todos widget */}
      {currentTodos.length > 0 && (
        <div className="shrink-0 px-3 pt-3 bg-[var(--bg-primary)]">
          <TodosWidget todos={currentTodos} isAgentResponding={isLoading} />
        </div>
      )}

      {/* Input area */}
      <div
        className="chat-input-container shrink-0 border-t border-[var(--border-default)] bg-[var(--bg-secondary)] p-3"
        data-chat-input
      >
        <ChatInput
          onSend={handleSendMessage}
          disabled={!isConnected || isLoading}
          isLoading={isLoading}
          placeholder="Ask about your traces... (press / for commands)"
        />
        <ConnectionStatus
          isConnected={isConnected}
          isConnecting={isConnecting}
          onReconnect={reconnect}
        >
          <div className="flex items-center gap-1">
            <ChatOptions disabled={isLoading} />
            <ModelSelector
              hasOpenai={userSettings?.has_openai_key ?? false}
              hasOpenrouter={userSettings?.has_openrouter_key ?? false}
              hasGateway={userSettings?.has_pydantic_ai_gateway_key ?? false}
              disabled={isLoading}
            />
          </div>
        </ConnectionStatus>
      </div>

      {/* Project selection modal */}
      <ProjectSelectModal
        isOpen={showProjectModal}
        onClose={() => {
          setShowProjectModal(false);
          setPendingMessage(null);
        }}
        onSelect={handleProjectSelected}
      />
    </div>
  );
}
