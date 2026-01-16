// Open side panel when extension icon is clicked
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id });
  }
});

// Enable side panel for Logfire pages
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!tab.url) return;

  const isLogfirePage =
    tab.url.includes('logfire.pydantic.dev') ||
    tab.url.includes('logfire-us.pydantic.dev') ||
    tab.url.includes('logfire-eu.pydantic.dev');

  if (isLogfirePage) {
    await chrome.sidePanel.setOptions({
      tabId,
      path: 'sidebar/index.html',
      enabled: true,
    });

    // Extract context when URL changes
    if (changeInfo.url || changeInfo.status === 'complete') {
      const context = extractLogfireContext(tab.url);
      if (context) {
        // Store context for the sidebar to access
        await chrome.storage.local.set({
          [`context_${tabId}`]: context,
        });

        // Notify sidebar about context change
        chrome.runtime
          .sendMessage({
            type: 'CONTEXT_UPDATED',
            tabId,
            context,
          })
          .catch(() => {
            // Sidebar might not be open yet, ignore error
          });
      }
    }
  } else {
    await chrome.sidePanel.setOptions({
      tabId,
      enabled: false,
    });
  }
});

// Message handler for content script and sidebar communication
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_CONTEXT') {
    const tabId = message.tabId || sender.tab?.id;
    if (tabId) {
      chrome.storage.local.get([`context_${tabId}`]).then((result) => {
        sendResponse(result[`context_${tabId}`] || null);
      });
      return true; // Keep channel open for async response
    }
  }

  if (message.type === 'TRACE_DETECTED') {
    // Content script detected a trace from DOM
    const tabId = sender.tab?.id;
    if (tabId) {
      chrome.storage.local.set({
        [`context_${tabId}`]: message.context,
      });
      // Forward to sidebar
      chrome.runtime
        .sendMessage({
          type: 'CONTEXT_UPDATED',
          tabId,
          context: message.context,
        })
        .catch(() => {});
    }
  }

  if (message.type === 'OPEN_SIDEBAR') {
    const tabId = sender.tab?.id;
    if (tabId) {
      chrome.sidePanel.open({ tabId });
    }
  }

  // Handle span context toggle from content script (multi-select)
  if (message.type === 'SPAN_CONTEXT_TOGGLED') {
    const tabId = sender.tab?.id;
    if (tabId) {
      // Get current contexts
      chrome.storage.local.get([`spanContexts_${tabId}`]).then((result) => {
        const contexts: SpanContext[] = result[`spanContexts_${tabId}`] || [];
        const spanContext = message.spanContext as SpanContext;
        const isSelected = message.selected as boolean;

        let newContexts: SpanContext[];
        if (isSelected) {
          // Add if not already present
          if (!contexts.some((c) => c.spanId === spanContext.spanId)) {
            newContexts = [...contexts, spanContext];
          } else {
            newContexts = contexts;
          }
        } else {
          // Remove
          newContexts = contexts.filter((c) => c.spanId !== spanContext.spanId);
        }

        chrome.storage.local.set({ [`spanContexts_${tabId}`]: newContexts });

        // Forward to sidebar
        chrome.runtime
          .sendMessage({
            type: 'SPAN_CONTEXTS_UPDATED',
            tabId,
            spanContexts: newContexts,
          })
          .catch(() => {});
      });
    }
  }

  // Legacy single span support - convert to multi-select
  if (message.type === 'SPAN_CONTEXT_DETECTED') {
    const tabId = sender.tab?.id;
    if (tabId) {
      // Get current contexts and add new one
      chrome.storage.local.get([`spanContexts_${tabId}`]).then((result) => {
        const contexts: SpanContext[] = result[`spanContexts_${tabId}`] || [];
        const spanContext = message.spanContext as SpanContext;

        if (!contexts.some((c) => c.spanId === spanContext.spanId)) {
          const newContexts = [...contexts, spanContext];
          chrome.storage.local.set({ [`spanContexts_${tabId}`]: newContexts });

          // Forward to sidebar
          chrome.runtime
            .sendMessage({
              type: 'SPAN_CONTEXTS_UPDATED',
              tabId,
              spanContexts: newContexts,
            })
            .catch(() => {});
        }
      });
    }
  }

  if (message.type === 'SPAN_CONTEXTS_CLEARED') {
    const tabId = sender.tab?.id || message.tabId;
    if (tabId) {
      chrome.storage.local.remove([`spanContexts_${tabId}`]);
      // Forward to sidebar
      chrome.runtime
        .sendMessage({
          type: 'SPAN_CONTEXTS_UPDATED',
          tabId,
          spanContexts: [],
        })
        .catch(() => {});
      // Notify content script to update UI
      chrome.tabs
        .sendMessage(tabId, {
          type: 'SPAN_SELECTION_CLEARED',
        })
        .catch(() => {});
    }
  }

  // Handle span removal from sidebar
  if (message.type === 'SPAN_CONTEXT_REMOVED') {
    const tabId = message.tabId;
    const spanId = message.spanId;
    if (tabId && spanId) {
      // Update storage
      chrome.storage.local.get([`spanContexts_${tabId}`]).then((result) => {
        const contexts: SpanContext[] = result[`spanContexts_${tabId}`] || [];
        const newContexts = contexts.filter((c) => c.spanId !== spanId);
        chrome.storage.local.set({ [`spanContexts_${tabId}`]: newContexts });
      });
      // Notify content script to update UI
      chrome.tabs
        .sendMessage(tabId, {
          type: 'SPAN_SELECTION_REMOVED',
          spanId,
        })
        .catch(() => {});
    }
  }

  // Legacy clear - also clears multi-select
  if (message.type === 'SPAN_CONTEXT_CLEARED') {
    const tabId = sender.tab?.id;
    if (tabId) {
      chrome.storage.local.remove([`spanContexts_${tabId}`]);
      chrome.runtime
        .sendMessage({
          type: 'SPAN_CONTEXTS_UPDATED',
          tabId,
          spanContexts: [],
        })
        .catch(() => {});
    }
  }

  if (message.type === 'GET_SPAN_CONTEXTS') {
    const tabId = message.tabId || sender.tab?.id;
    if (tabId) {
      chrome.storage.local.get([`spanContexts_${tabId}`]).then((result) => {
        sendResponse(result[`spanContexts_${tabId}`] || []);
      });
      return true; // Keep channel open for async response
    }
  }

  // Legacy single get - return first from array
  if (message.type === 'GET_SPAN_CONTEXT') {
    const tabId = message.tabId || sender.tab?.id;
    if (tabId) {
      chrome.storage.local.get([`spanContexts_${tabId}`]).then((result) => {
        const contexts = result[`spanContexts_${tabId}`] || [];
        sendResponse(contexts[0] || null);
      });
      return true;
    }
  }
});

interface SpanContext {
  traceId: string;
  spanId: string;
  spanName?: string;
  otelScopeName?: string;
}

// Clean up stored context when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.remove([`context_${tabId}`, `spanContexts_${tabId}`]);
});

/**
 * Extract Logfire context (trace_id, project) from URL
 */
function extractLogfireContext(url: string): LogfireContext | null {
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;

    // Pattern: /project/{org}/{project}/traces/{trace_id}
    const traceMatch = pathname.match(/\/project\/([^/]+)\/([^/]+)\/traces\/([a-f0-9]{32})/i);
    if (traceMatch) {
      return {
        organization: traceMatch[1],
        project: traceMatch[2],
        traceId: traceMatch[3],
        url,
      };
    }

    // Pattern: /project/{org}/{project}/live with trace query param
    const projectMatch = pathname.match(/\/project\/([^/]+)\/([^/]+)/);
    const traceParam = urlObj.searchParams.get('trace');

    if (projectMatch) {
      return {
        organization: projectMatch[1],
        project: projectMatch[2],
        traceId: traceParam || undefined,
        url,
      };
    }

    return null;
  } catch {
    return null;
  }
}

interface LogfireContext {
  organization: string;
  project: string;
  traceId?: string;
  url: string;
}

export type { LogfireContext };
