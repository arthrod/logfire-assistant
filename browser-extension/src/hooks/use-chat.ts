import { nanoid } from 'nanoid';
import { useCallback, useEffect, useRef } from 'react';
import { WS_ENDPOINT } from '@/lib/constants';
import type { AttachedFile } from '@/sidebar/components/FileCarousel';
import { useChatStore } from '@/stores/chat-store';
import { useContextStore } from '@/stores/context-store';
import { useEnvironmentStore } from '@/stores/environment-store';
import { useModelStore } from '@/stores/model-store';
import { useProjectsStore } from '@/stores/projects-store';
import { useSettingsStore } from '@/stores/settings-store';
import type { ChatMessage, SpanContext, Todo, ToolCall, WSMessage } from '@/types';
import { useWebSocket } from './use-websocket';

// Meta tools that shouldn't trigger new message creation
const META_TOOLS = ['write_todos'];

// Small delay before processing tool results to ensure running indicator is visible
const TOOL_RESULT_DELAY_MS = 100;

export function useChat() {
  const currentMessageId = useRef<string | null>(null);
  // Tracks if current message has "visible" content (text or non-meta tools)
  const currentMessageHasVisibleContent = useRef<boolean>(false);

  const {
    messages,
    conversationId,
    isLoading,
    error,
    currentTodos,
    projectMemoryEnabled,
    addMessage,
    updateMessage,
    addToolCall,
    updateToolCall,
    setLoading,
    setError,
    setConversationId,
    setCurrentTodos,
    clearMessages,
  } = useChatStore();

  const { context, spanContexts, setSpanContexts, removeSpanContext, clearSpanContexts } =
    useContextStore();
  const { backendUrl, authToken, resolvedTheme } = useSettingsStore();
  const { selected: selectedEnvironments } = useEnvironmentStore();
  const { getCurrentProject } = useProjectsStore();
  const { selectedModel } = useModelStore();

  // Listen for span context messages from background script
  useEffect(() => {
    const handleMessage = (message: {
      type: string;
      spanContexts?: SpanContext[];
      spanContext?: SpanContext;
    }) => {
      if (message.type === 'SPAN_CONTEXTS_UPDATED' && message.spanContexts) {
        setSpanContexts(message.spanContexts);
      }
      // Legacy single span support
      else if (message.type === 'SPAN_CONTEXT_DETECTED' && message.spanContext) {
        setSpanContexts([message.spanContext]);
      } else if (
        message.type === 'SPAN_CONTEXT_CLEARED' ||
        message.type === 'SPAN_CONTEXTS_CLEARED'
      ) {
        clearSpanContexts();
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);

    // Check for stored span contexts on mount (in case sidebar opened after context was set)
    chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      if (tab?.id) {
        chrome.runtime.sendMessage(
          { type: 'GET_SPAN_CONTEXTS', tabId: tab.id },
          (storedContexts) => {
            if (storedContexts && storedContexts.length > 0 && spanContexts.length === 0) {
              setSpanContexts(storedContexts);
            }
          }
        );
      }
    });

    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, [setSpanContexts, clearSpanContexts, spanContexts.length]);

  // Build WebSocket URL
  const wsUrl = authToken
    ? `${backendUrl.replace('http', 'ws')}${WS_ENDPOINT}?token=${authToken}`
    : '';

  // Handle incoming WebSocket messages
  const handleMessage = useCallback(
    (data: unknown) => {
      const message = data as WSMessage;

      switch (message.type) {
        case 'model_request_start': {
          // Only create new message if current has VISIBLE content
          // (text or non-meta tools like query_logfire_data)
          // This prevents empty messages from meta-only tool calls
          if (currentMessageId.current && currentMessageHasVisibleContent.current) {
            // Mark previous message as not streaming (removes cursor)
            updateMessage(currentMessageId.current, (msg) => ({
              ...msg,
              isStreaming: false,
            }));
            // Reset for potential new message
            currentMessageHasVisibleContent.current = false;
            currentMessageId.current = null;
          }
          // Don't create message here - wait for actual content
          break;
        }

        case 'text_delta': {
          // Append text to current message
          const delta = message.data as { content?: string };
          if (delta?.content) {
            // Create message if we don't have one
            if (!currentMessageId.current) {
              const assistantMessage: ChatMessage = {
                id: nanoid(),
                role: 'assistant',
                content: '',
                timestamp: new Date(),
                isStreaming: true,
                toolCalls: [],
              };
              currentMessageId.current = assistantMessage.id;
              addMessage(assistantMessage);
            }
            currentMessageHasVisibleContent.current = true;
            updateMessage(currentMessageId.current, (msg) => ({
              ...msg,
              content: msg.content + delta.content,
            }));
          }
          break;
        }

        case 'tool_call': {
          // Add tool call to current message
          const toolData = message.data as {
            tool_name?: string;
            tool_call_id?: string;
            args?: Record<string, unknown>;
          };
          if (toolData?.tool_name) {
            const isMetaTool = META_TOOLS.includes(toolData.tool_name);

            // Create message if we don't have one
            if (!currentMessageId.current) {
              const assistantMessage: ChatMessage = {
                id: nanoid(),
                role: 'assistant',
                content: '',
                timestamp: new Date(),
                isStreaming: true,
                toolCalls: [],
              };
              currentMessageId.current = assistantMessage.id;
              addMessage(assistantMessage);
            }

            // Only mark as visible content for non-meta tools
            if (!isMetaTool) {
              currentMessageHasVisibleContent.current = true;
            }

            const toolCall: ToolCall = {
              id: toolData.tool_call_id || nanoid(),
              name: toolData.tool_name,
              args: toolData.args || {},
              status: 'running',
            };
            addToolCall(currentMessageId.current, toolCall);
          }
          break;
        }

        case 'tool_result': {
          // Update tool call with result
          const resultData = message.data as {
            tool_call_id?: string;
            content?: string;
          };
          if (currentMessageId.current && resultData?.tool_call_id) {
            // Capture values for closure
            const messageId = currentMessageId.current;
            const toolCallId = resultData.tool_call_id;
            const content = resultData.content;

            // Try to parse chart_url from result if it's JSON
            let chartUrl: string | undefined;
            if (content) {
              try {
                const parsed = JSON.parse(content);
                if (parsed.success && parsed.chart_url) {
                  chartUrl = parsed.chart_url;
                }
              } catch {
                // Not JSON or doesn't have chart_url, that's fine
              }
            }

            // Small delay to ensure running indicator has time to render
            // This prevents fast-completing tools from skipping the running state
            setTimeout(() => {
              updateToolCall(messageId, toolCallId, (tc) => ({
                ...tc,
                result: content,
                status: 'completed',
                chartUrl,
              }));
            }, TOOL_RESULT_DELAY_MS);
          }
          break;
        }

        case 'final_result':
        case 'complete': {
          // Mark message as complete
          if (currentMessageId.current) {
            updateMessage(currentMessageId.current, (msg) => ({
              ...msg,
              isStreaming: false,
            }));
          }
          currentMessageId.current = null;
          currentMessageHasVisibleContent.current = false;
          setLoading(false);
          break;
        }

        case 'error': {
          const errorData = message.data as { message?: string };
          setError(errorData?.message || 'An error occurred');
          setLoading(false);
          if (currentMessageId.current) {
            updateMessage(currentMessageId.current, (msg) => ({
              ...msg,
              isStreaming: false,
            }));
          }
          currentMessageId.current = null;
          currentMessageHasVisibleContent.current = false;
          break;
        }

        case 'conversation_created': {
          const convData = message.data as { conversation_id?: string };
          if (convData?.conversation_id) {
            setConversationId(convData.conversation_id);
          }
          break;
        }

        case 'todos_update': {
          // Update global todos for sticky widget
          const todosData = message.data as { todos?: Todo[] };
          if (todosData?.todos) {
            setCurrentTodos(todosData.todos);
          }
          break;
        }
      }
    },
    [
      addMessage,
      updateMessage,
      addToolCall,
      updateToolCall,
      setLoading,
      setError,
      setConversationId,
      setCurrentTodos,
    ]
  );

  const { isConnected, isConnecting, send, reconnect } = useWebSocket({
    url: wsUrl,
    onMessage: handleMessage,
    onClose: () => setLoading(false),
    onError: () => setError('Connection lost'),
  });

  // Send a chat message
  const sendMessage = useCallback(
    (content: string, attachments?: AttachedFile[]) => {
      // Require text message (attachments alone are not enough)
      if (!content.trim() || isLoading) return;

      // Add user message to store
      const userMessage: ChatMessage = {
        id: nanoid(),
        role: 'user',
        content: content.trim(),
        timestamp: new Date(),
        // Include attachment previews for display
        attachments: attachments?.map((a) => ({
          id: a.id,
          filename: a.file.name,
          contentType: a.file.type,
          fileSize: a.file.size,
          preview: a.preview,
          url: a.uploadedUrl,
        })),
      };
      addMessage(userMessage);
      setLoading(true);
      setError(null);

      // Get current project for new conversations
      const currentProject = getCurrentProject();

      // Prepare attachments for backend (only send storage paths)
      const attachmentData = attachments
        ?.filter((a) => a.storagePath) // Only include uploaded files
        .map((a) => ({
          filename: a.file.name,
          content_type: a.file.type,
          file_size: a.file.size,
          storage_path: a.storagePath!,
        }));

      // Send to backend with context
      send({
        type: 'chat',
        message: content.trim(),
        conversation_id: conversationId,
        // Include project_id for new conversations
        project_id: !conversationId ? currentProject?.id : undefined,
        // Include selected environments
        environments: selectedEnvironments,
        // Include model selection (if user selected one)
        model: selectedModel?.id,
        provider: selectedModel?.provider,
        // Project memory feature
        project_memory_enabled: projectMemoryEnabled,
        // Include attachments
        attachments: attachmentData,
        context: {
          trace_id: context?.traceId,
          project: context?.project ? `${context.organization}/${context.project}` : undefined,
          logfire_time_range: context?.timeRange,
          user_current_time: new Date().toISOString(),
          user_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          // Theme for chart generation
          theme: resolvedTheme,
          // Include span contexts if available (supports multiple)
          span_contexts:
            spanContexts.length > 0
              ? spanContexts.map((sc) => ({
                  trace_id: sc.traceId,
                  span_id: sc.spanId,
                  span_name: sc.spanName,
                  otel_scope_name: sc.otelScopeName,
                }))
              : undefined,
        },
      });
    },
    [
      addMessage,
      setLoading,
      setError,
      send,
      context,
      spanContexts,
      isLoading,
      conversationId,
      getCurrentProject,
      selectedEnvironments,
      selectedModel,
      resolvedTheme,
      projectMemoryEnabled,
    ]
  );

  return {
    messages,
    conversationId,
    isLoading,
    isConnected,
    isConnecting,
    error,
    sendMessage,
    clearMessages,
    reconnect,
    // Span contexts (multi-select)
    spanContexts,
    removeSpanContext,
    clearSpanContexts,
    // Todos
    currentTodos,
  };
}
