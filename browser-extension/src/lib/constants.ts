// Default backend URL
export const DEFAULT_BACKEND_URL = 'http://localhost:8000';

// WebSocket endpoint
export const WS_ENDPOINT = '/api/v1/ws/pydra';

// Storage keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'pydra_auth_token',
  SETTINGS: 'pydra_settings',
  CONVERSATIONS: 'pydra_conversations',
} as const;

// Logfire URLs
export const LOGFIRE_URLS = {
  US: 'https://logfire-us.pydantic.dev',
  EU: 'https://logfire-eu.pydantic.dev',
  MAIN: 'https://logfire.pydantic.dev',
} as const;

// WebSocket reconnection settings
export const WS_RECONNECT = {
  MAX_ATTEMPTS: 5,
  INITIAL_DELAY: 1000,
  MAX_DELAY: 30000,
} as const;

// UI Constants
export const UI = {
  SIDEBAR_WIDTH: 380,
  MAX_MESSAGE_LENGTH: 10000,
  MAX_TOOL_RESULT_DISPLAY: 500,
} as const;

// Quick actions for the chat
export const QUICK_ACTIONS = [
  {
    id: 'analyze-trace',
    label: 'Analyze this trace',
    prompt: 'Analyze the current trace and explain what happened.',
    requiresTraceId: true,
  },
  {
    id: 'find-errors',
    label: 'Find recent errors',
    prompt: 'Search for errors in the last 24 hours and summarize the most common issues.',
    requiresTraceId: false,
  },
  {
    id: 'compare-traces',
    label: 'Compare traces',
    prompt: 'Help me compare this trace with another one. What information do you need?',
    requiresTraceId: true,
  },
  {
    id: 'llm-usage',
    label: 'LLM usage summary',
    prompt: 'Show me a summary of LLM token usage and costs for the last 24 hours.',
    requiresTraceId: false,
  },
  {
    id: 'health-check',
    label: 'Service health',
    prompt: 'Give me a health overview of all services in the last hour.',
    requiresTraceId: false,
  },
] as const;
