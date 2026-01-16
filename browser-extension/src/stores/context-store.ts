import { create } from 'zustand';
import type { LogfireContext, SpanContext } from '@/types';

interface ContextState {
  context: LogfireContext | null;
  tabId: number | null;
  spanContexts: SpanContext[];
  setContext: (context: LogfireContext | null) => void;
  setTabId: (tabId: number | null) => void;
  clearContext: () => void;
  addSpanContext: (spanContext: SpanContext) => void;
  removeSpanContext: (spanId: string) => void;
  toggleSpanContext: (spanContext: SpanContext) => void;
  isSpanSelected: (spanId: string) => boolean;
  clearSpanContexts: () => void;
  setSpanContexts: (contexts: SpanContext[]) => void;
}

export const useContextStore = create<ContextState>((set, get) => ({
  context: null,
  tabId: null,
  spanContexts: [],

  setContext: (context) => set({ context }),

  setTabId: (tabId) => set({ tabId }),

  clearContext: () => set({ context: null }),

  addSpanContext: (spanContext) => {
    set((state) => {
      // Don't add duplicates
      if (state.spanContexts.some((sc) => sc.spanId === spanContext.spanId)) {
        return state;
      }
      return { spanContexts: [...state.spanContexts, spanContext] };
    });
  },

  removeSpanContext: (spanId) => {
    set((state) => ({
      spanContexts: state.spanContexts.filter((sc) => sc.spanId !== spanId),
    }));
    // Notify background script to update storage and content script
    chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      if (tab?.id) {
        chrome.runtime.sendMessage({
          type: 'SPAN_CONTEXT_REMOVED',
          tabId: tab.id,
          spanId,
        });
      }
    });
  },

  toggleSpanContext: (spanContext) => {
    const isSelected = get().spanContexts.some((sc) => sc.spanId === spanContext.spanId);
    if (isSelected) {
      get().removeSpanContext(spanContext.spanId);
    } else {
      get().addSpanContext(spanContext);
    }
  },

  isSpanSelected: (spanId) => {
    return get().spanContexts.some((sc) => sc.spanId === spanId);
  },

  clearSpanContexts: () => {
    set({ spanContexts: [] });
    // Notify background script to clear storage and update content script
    chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      if (tab?.id) {
        chrome.runtime.sendMessage({
          type: 'SPAN_CONTEXTS_CLEARED',
          tabId: tab.id,
        });
      }
    });
  },

  setSpanContexts: (contexts) => {
    set({ spanContexts: contexts });
  },
}));
