import { useSettingsStore } from '@/stores/settings-store';
import type {
  Project,
  ProjectCreate,
  ProjectEnvironment,
  ProjectList,
  ProjectUpdate,
} from '@/types/project';

export interface UserSettings {
  has_logfire_token: boolean;
  has_openai_key: boolean;
  has_openrouter_key: boolean;
  has_pydantic_ai_gateway_key: boolean;
  logfire_token_preview: string | null;
  openai_key_preview: string | null;
  openrouter_key_preview: string | null;
  pydantic_ai_gateway_key_preview: string | null;
  custom_instructions: string | null;
}

export interface UserSettingsUpdate {
  logfire_read_token?: string | null;
  openai_api_key?: string | null;
  openrouter_api_key?: string | null;
  pydantic_ai_gateway_key?: string | null;
  custom_instructions?: string | null;
}

export interface Conversation {
  id: string;
  title: string | null;
  project_id: string | null;
  project_name: string | null;
  is_archived: boolean;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  search_snippet: string | null;
}

export interface ConversationWithMessages extends Conversation {
  messages: Message[];
}

export interface MessageSegmentRecord {
  id: string;
  sequence: number;
  segment_type: 'text' | 'tool_call';
  content: string | null;
  tool_call_id: string | null;
}

export interface AttachmentRecord {
  id: string;
  filename: string;
  content_type: string;
  file_size: number;
  url: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model_name: string | null;
  tokens_used: number | null;
  created_at: string;
  tool_calls: ToolCallRecord[];
  segments: MessageSegmentRecord[];
  attachments: AttachmentRecord[];
}

export interface ToolCallRecord {
  id: string;
  message_id: string;
  tool_call_id: string;
  tool_name: string;
  args: Record<string, unknown>;
  result: string | null;
  status: 'pending' | 'running' | 'completed' | 'failed';
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  chart_url: string | null;
}

export interface ConversationList {
  items: Conversation[];
  total: number;
}

export interface AttachmentUpload {
  id: string;
  filename: string;
  content_type: string;
  file_size: number;
  storage_path: string;
  url: string;
}

// Custom Prompts
export interface CustomPrompt {
  id: string;
  user_id: string;
  name: string;
  prompt: string;
  is_enabled: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface CustomPromptCreate {
  name: string;
  prompt: string;
}

export interface CustomPromptUpdate {
  name?: string;
  prompt?: string;
  is_enabled?: boolean;
}

export interface PromptsConfig {
  custom_prompts: CustomPrompt[];
  disabled_builtin_ids: string[];
}

class ApiClient {
  private getBaseUrl(): string {
    return useSettingsStore.getState().backendUrl;
  }

  private getAuthToken(): string | undefined {
    return useSettingsStore.getState().authToken;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const token = this.getAuthToken();
    const baseUrl = this.getBaseUrl();

    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      // Handle FastAPI validation errors (422)
      if (Array.isArray(error.detail)) {
        // Format: [{"loc": ["body", "field"], "msg": "error message"}]
        const messages = error.detail.map((e: { loc?: string[]; msg?: string }) => {
          const field = e.loc?.slice(1).join('.') || 'unknown';
          return `${field}: ${e.msg || 'validation error'}`;
        });
        throw new Error(messages.join('; '));
      }
      throw new Error(error.detail || `API error: ${response.status}`);
    }

    // Handle 204 No Content responses
    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  // User Settings
  async getUserSettings(): Promise<UserSettings> {
    return this.request<UserSettings>('/api/v1/users/me/settings');
  }

  async updateUserSettings(data: UserSettingsUpdate): Promise<UserSettings> {
    return this.request<UserSettings>('/api/v1/users/me/settings', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  // Conversations
  async listConversations(
    skip = 0,
    limit = 50,
    options?: {
      includeArchived?: boolean;
      projectId?: string;
      search?: string;
    }
  ): Promise<ConversationList> {
    const params = new URLSearchParams({
      skip: skip.toString(),
      limit: limit.toString(),
      include_archived: (options?.includeArchived ?? false).toString(),
    });
    if (options?.projectId) {
      params.set('project_id', options.projectId);
    }
    if (options?.search) {
      params.set('search', options.search);
    }
    return this.request<ConversationList>(`/api/v1/conversations?${params.toString()}`);
  }

  async getConversation(id: string): Promise<ConversationWithMessages> {
    return this.request<ConversationWithMessages>(`/api/v1/conversations/${id}`);
  }

  async createConversation(title?: string): Promise<Conversation> {
    return this.request<Conversation>('/api/v1/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  }

  async updateConversation(
    id: string,
    data: { title?: string; is_archived?: boolean; is_pinned?: boolean }
  ): Promise<Conversation> {
    return this.request<Conversation>(`/api/v1/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteConversation(id: string): Promise<void> {
    await fetch(`${this.getBaseUrl()}/api/v1/conversations/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.getAuthToken()}`,
      },
    });
  }

  // Projects
  async listProjects(): Promise<ProjectList> {
    return this.request<ProjectList>('/api/v1/projects');
  }

  async getProject(id: string): Promise<Project> {
    return this.request<Project>(`/api/v1/projects/${id}`);
  }

  async createProject(data: ProjectCreate): Promise<Project> {
    return this.request<Project>('/api/v1/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProject(id: string, data: ProjectUpdate): Promise<Project> {
    return this.request<Project>(`/api/v1/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteProject(id: string): Promise<void> {
    await fetch(`${this.getBaseUrl()}/api/v1/projects/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.getAuthToken()}`,
      },
    });
  }

  async syncProjectEnvironments(id: string): Promise<ProjectEnvironment[]> {
    return this.request<ProjectEnvironment[]>(`/api/v1/projects/${id}/sync`, {
      method: 'POST',
    });
  }

  async updateProjectDefaultEnvironments(
    id: string,
    environmentNames: string[]
  ): Promise<ProjectEnvironment[]> {
    return this.request<ProjectEnvironment[]>(`/api/v1/projects/${id}/environments`, {
      method: 'PATCH',
      body: JSON.stringify({ environment_names: environmentNames }),
    });
  }

  // Attachments
  async uploadAttachment(file: File): Promise<AttachmentUpload> {
    const token = this.getAuthToken();
    const baseUrl = this.getBaseUrl();

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${baseUrl}/api/v1/attachments/upload`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || `Upload failed: ${response.status}`);
    }

    return response.json();
  }

  getAttachmentUrl(url: string): string {
    const token = this.getAuthToken();
    const baseUrl = this.getBaseUrl();
    // Add token as query param for image display
    return `${baseUrl}${url}?token=${token}`;
  }

  // Custom Prompts
  async getPromptsConfig(): Promise<PromptsConfig> {
    return this.request<PromptsConfig>('/api/v1/prompts');
  }

  async createCustomPrompt(data: CustomPromptCreate): Promise<CustomPrompt> {
    return this.request<CustomPrompt>('/api/v1/prompts/custom', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCustomPrompt(id: string, data: CustomPromptUpdate): Promise<CustomPrompt> {
    return this.request<CustomPrompt>(`/api/v1/prompts/custom/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteCustomPrompt(id: string): Promise<void> {
    await fetch(`${this.getBaseUrl()}/api/v1/prompts/custom/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.getAuthToken()}`,
      },
    });
  }

  async toggleBuiltinPrompt(builtinPromptId: string, isEnabled: boolean): Promise<void> {
    await this.request('/api/v1/prompts/builtin/toggle', {
      method: 'POST',
      body: JSON.stringify({
        builtin_prompt_id: builtinPromptId,
        is_enabled: isEnabled,
      }),
    });
  }
}

export const api = new ApiClient();
