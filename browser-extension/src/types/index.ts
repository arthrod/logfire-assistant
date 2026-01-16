// Message roles
export type MessageRole = 'user' | 'assistant' | 'system';

// Tool call status
export type ToolCallStatus = 'pending' | 'running' | 'completed' | 'error';

// Tool call data
export interface ToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result?: unknown;
  status: ToolCallStatus;
  // Chart URL if tool generated a chart (e.g., generate_chart tool)
  chartUrl?: string;
}

// Todo status for task tracking
export type TodoStatus = 'pending' | 'in_progress' | 'completed';

// Todo item from agent
export interface Todo {
  content: string; // What needs to be done (imperative)
  status: TodoStatus;
  active_form: string; // What is being done (present continuous)
}

// Message segment type
export type MessageSegmentType = 'text' | 'tool_call';

// Message segment - preserves the order of text and tool calls from streaming
export interface MessageSegment {
  id: string;
  sequence: number;
  segment_type: MessageSegmentType;
  content?: string; // For text segments
  tool_call_id?: string; // For tool_call segments
}

// Message attachment - file or image attached to a message
export interface MessageAttachment {
  id: string;
  filename: string;
  contentType: string;
  fileSize: number;
  preview?: string; // Data URL for image preview
  url?: string; // Backend URL to access the file
}

// Chat message
export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: Date;
  toolCalls?: ToolCall[];
  isStreaming?: boolean;
  todos?: Todo[]; // Task progress for this message
  attachments?: MessageAttachment[]; // Files/images attached to this message
  // Segments preserve the exact order of text and tool calls from streaming
  // If present, should be used for rendering instead of flat content/toolCalls
  segments?: MessageSegment[];
}

// Time range from Logfire URL
export type LogfireTimeRange =
  | { type: 'relative'; last: string } // e.g., { type: "relative", last: "6h" }
  | { type: 'absolute'; since: string; until: string }; // ISO timestamps

// Logfire context from URL/DOM
export interface LogfireContext {
  organization?: string;
  project?: string;
  traceId?: string;
  timeRange?: LogfireTimeRange;
  url: string;
}

// WebSocket event types from backend
export type WSEventType =
  | 'user_prompt'
  | 'user_prompt_processed'
  | 'model_request_start'
  | 'part_start'
  | 'text_delta'
  | 'tool_call_delta'
  | 'call_tools_start'
  | 'tool_call'
  | 'tool_result'
  | 'final_result_start'
  | 'final_result'
  | 'complete'
  | 'error'
  | 'conversation_created'
  | 'message_saved'
  | 'environments'
  | 'environments_updated'
  | 'todos_update';

// Environment data from backend
export interface EnvironmentData {
  environments: string[];
  cached: boolean;
  selected: string[];
  error?: string;
}

// WebSocket message structure
export interface WSMessage {
  type: WSEventType;
  data?: unknown;
}

// Font family options
export type FontFamily = 'inter' | 'system' | 'roboto' | 'georgia' | 'merriweather';

// Appearance settings for customization
export interface AppearanceSettings {
  fontFamily: FontFamily;
}

// Settings stored in extension
export interface ExtensionSettings {
  backendUrl: string;
  authToken?: string;
  theme: 'light' | 'dark' | 'system';
  appearance: AppearanceSettings;
}

// Auth state
export interface AuthState {
  isAuthenticated: boolean;
  user?: {
    id: string;
    email: string;
    name?: string;
  };
  token?: string;
}

// Chrome message types
export interface ChromeMessage {
  type: string;
  [key: string]: unknown;
}

export interface ContextUpdatedMessage extends ChromeMessage {
  type: 'CONTEXT_UPDATED';
  tabId: number;
  context: LogfireContext;
}

export interface GetContextMessage extends ChromeMessage {
  type: 'GET_CONTEXT';
  tabId?: number;
}

export interface TraceDetectedMessage extends ChromeMessage {
  type: 'TRACE_DETECTED';
  context: LogfireContext;
}

export interface OpenSidebarMessage extends ChromeMessage {
  type: 'OPEN_SIDEBAR';
}

// Span context from Logfire details panel
export interface SpanContext {
  traceId: string;
  spanId: string;
  spanName?: string;
  otelScopeName?: string;
}

export interface SpanContextMessage extends ChromeMessage {
  type: 'SPAN_CONTEXT_DETECTED';
  spanContext: SpanContext;
}

export interface SpanContextToggledMessage extends ChromeMessage {
  type: 'SPAN_CONTEXT_TOGGLED';
  spanContext: SpanContext;
  selected: boolean;
}

export interface SpanContextClearedMessage extends ChromeMessage {
  type: 'SPAN_CONTEXT_CLEARED';
}

export interface SpanContextsClearedMessage extends ChromeMessage {
  type: 'SPAN_CONTEXTS_CLEARED';
}
