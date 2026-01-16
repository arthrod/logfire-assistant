export type LLMProvider = 'openai' | 'openrouter' | 'pydantic_ai_gateway';

export interface ModelConfig {
  id: string;
  name: string;
  provider: LLMProvider;
}

export const OPENAI_MODELS: ModelConfig[] = [
  { id: 'gpt-5.2', name: 'GPT-5.2', provider: 'openai' },
  { id: 'gpt-5-mini', name: 'GPT-5 Mini', provider: 'openai' },
  { id: 'gpt-4.1', name: 'GPT-4.1', provider: 'openai' },
];

export const OPENROUTER_MODELS: ModelConfig[] = [
  { id: 'anthropic/claude-sonnet-4.5', name: 'Claude Sonnet 4.5', provider: 'openrouter' },
  { id: 'anthropic/claude-opus-4.5', name: 'Claude Opus 4.5', provider: 'openrouter' },
  { id: 'anthropic/claude-haiku-4.5', name: 'Claude Haiku 4.5', provider: 'openrouter' },
  { id: 'anthropic/claude-sonnet-4', name: 'Claude Sonnet 4', provider: 'openrouter' },
  { id: 'anthropic/claude-3.7-sonnet', name: 'Claude 3.7 Sonnet', provider: 'openrouter' },
  { id: 'anthropic/claude-3.5-haiku', name: 'Claude 3.5 Haiku', provider: 'openrouter' },
  { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet', provider: 'openrouter' },
  { id: 'anthropic/claude-3-haiku', name: 'Claude 3 Haiku', provider: 'openrouter' },
  { id: 'anthropic/claude-opus-4.1', name: 'Claude Opus 4.1', provider: 'openrouter' },
  { id: 'anthropic/claude-opus-4', name: 'Claude Opus 4', provider: 'openrouter' },
  { id: 'google/gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', provider: 'openrouter' },
  { id: 'google/gemini-3-pro-preview', name: 'Gemini 3 Pro Preview', provider: 'openrouter' },
  { id: 'openai/gpt-5.2', name: 'GPT-5.2 (OpenRouter)', provider: 'openrouter' },
  { id: 'openai/gpt-4.1', name: 'GPT-4.1 (OpenRouter)', provider: 'openrouter' },
  { id: 'openai/gpt-5.1', name: 'GPT-5.1 (OpenRouter)', provider: 'openrouter' },
  { id: 'x-ai/grok-code-fast-1', name: 'Grok Code Fast 1', provider: 'openrouter' },
];

export const GATEWAY_MODELS: ModelConfig[] = [
  { id: 'gateway/openai:gpt-5', name: 'GPT-5 (Gateway)', provider: 'pydantic_ai_gateway' },
  { id: 'gateway/openai:gpt-4.1', name: 'GPT-4.1 (Gateway)', provider: 'pydantic_ai_gateway' },
  {
    id: 'gateway/anthropic:claude-sonnet-4-5',
    name: 'Claude Sonnet 4.5 (Gateway)',
    provider: 'pydantic_ai_gateway',
  },
  {
    id: 'gateway/anthropic:claude-opus-4-5',
    name: 'Claude Opus 4.5 (Gateway)',
    provider: 'pydantic_ai_gateway',
  },
  {
    id: 'gateway/anthropic:claude-haiku-4-5',
    name: 'Claude Haiku 4.5 (Gateway)',
    provider: 'pydantic_ai_gateway',
  },
  {
    id: 'gateway/anthropic:claude-sonnet-4',
    name: 'Claude Sonnet 4 (Gateway)',
    provider: 'pydantic_ai_gateway',
  },
  {
    id: 'gateway/google-vertex:gemini-2.5-flash',
    name: 'Gemini 2.5 Flash (Gateway)',
    provider: 'pydantic_ai_gateway',
  },
  {
    id: 'gateway/google-vertex:gemini-2.5-pro',
    name: 'Gemini 2.5 Pro (Gateway)',
    provider: 'pydantic_ai_gateway',
  },
  {
    id: 'gateway/groq:llama-3.3-70b-versatile',
    name: 'Llama 3.3 70B (Gateway)',
    provider: 'pydantic_ai_gateway',
  },
];

export function getAvailableModels(
  hasOpenai: boolean,
  hasOpenrouter: boolean,
  hasGateway: boolean = false
): ModelConfig[] {
  const models: ModelConfig[] = [];

  if (hasOpenai) {
    models.push(...OPENAI_MODELS);
  }
  if (hasOpenrouter) {
    models.push(...OPENROUTER_MODELS);
  }
  if (hasGateway) {
    models.push(...GATEWAY_MODELS);
  }

  return models;
}

export function getDefaultModel(
  hasOpenai: boolean,
  hasOpenrouter: boolean,
  hasGateway: boolean = false
): ModelConfig | null {
  if (hasGateway) {
    return GATEWAY_MODELS.find((m) => m.id === 'gateway/anthropic:claude-sonnet-4-5') || null;
  }
  if (hasOpenrouter) {
    return OPENROUTER_MODELS.find((m) => m.id === 'anthropic/claude-sonnet-4') || null;
  }
  if (hasOpenai) {
    return OPENAI_MODELS.find((m) => m.id === 'gpt-4.1') || null;
  }
  return null;
}
