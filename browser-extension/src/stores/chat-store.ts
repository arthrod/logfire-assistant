import { create } from 'zustand';
import type { ChatMessage, Todo, ToolCall } from '@/types';

interface ChatState {
  messages: ChatMessage[];
  conversationId: string | null;
  isLoading: boolean;
  error: string | null;
  currentTodos: Todo[];
  projectMemoryEnabled: boolean;

  addMessage: (message: ChatMessage) => void;
  setProjectMemoryEnabled: (enabled: boolean) => void;
  updateMessage: (id: string, updater: (msg: ChatMessage) => ChatMessage) => void;
  addToolCall: (messageId: string, toolCall: ToolCall) => void;
  updateToolCall: (
    messageId: string,
    toolCallId: string,
    updater: (tc: ToolCall) => ToolCall
  ) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setConversationId: (id: string | null) => void;
  setCurrentTodos: (todos: Todo[]) => void;
  loadConversation: (id: string, messages: ChatMessage[]) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  conversationId: null,
  isLoading: false,
  error: null,
  currentTodos: [],
  projectMemoryEnabled: false,

  setProjectMemoryEnabled: (enabled) => set({ projectMemoryEnabled: enabled }),

  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),

  updateMessage: (id, updater) =>
    set((state) => ({
      messages: state.messages.map((msg) => (msg.id === id ? updater(msg) : msg)),
    })),

  addToolCall: (messageId, toolCall) =>
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === messageId ? { ...msg, toolCalls: [...(msg.toolCalls || []), toolCall] } : msg
      ),
    })),

  updateToolCall: (messageId, toolCallId, updater) =>
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === messageId
          ? {
              ...msg,
              toolCalls: msg.toolCalls?.map((tc) => (tc.id === toolCallId ? updater(tc) : tc)),
            }
          : msg
      ),
    })),

  setLoading: (loading) => set({ isLoading: loading }),

  setError: (error) => set({ error }),

  setConversationId: (id) => set({ conversationId: id }),

  setCurrentTodos: (todos) => set({ currentTodos: todos }),

  loadConversation: (id, messages) => {
    console.log('[Pydra] chat-store loadConversation:', id, 'with', messages.length, 'messages');
    set({
      conversationId: id,
      messages,
      error: null,
    });
  },

  clearMessages: () => set({ messages: [], conversationId: null, error: null, currentTodos: [] }),
}));
