from enum import Enum

from pydantic import BaseModel


class LLMProvider(str, Enum):
    """Supported LLM providers."""

    OPENAI = "openai"
    OPENROUTER = "openrouter"
    PYDANTIC_AI_GATEWAY = "pydantic_ai_gateway"


class ModelInfo(BaseModel):
    """Information about an available model."""

    id: str
    display_name: str
    provider: LLMProvider


OPENAI_MODELS: list[ModelInfo] = [
    ModelInfo(id="gpt-5.2", display_name="GPT-5.2", provider=LLMProvider.OPENAI),
    ModelInfo(id="gpt-5-mini", display_name="GPT-5 Mini", provider=LLMProvider.OPENAI),
    ModelInfo(id="gpt-4.1", display_name="GPT-4.1", provider=LLMProvider.OPENAI),
]

OPENROUTER_MODELS: list[ModelInfo] = [
    # Anthropic Claude models
    ModelInfo(
        id="anthropic/claude-sonnet-4.5",
        display_name="Claude Sonnet 4.5",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-opus-4.5",
        display_name="Claude Opus 4.5",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-haiku-4.5",
        display_name="Claude Haiku 4.5",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-sonnet-4",
        display_name="Claude Sonnet 4",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-3.7-sonnet",
        display_name="Claude 3.7 Sonnet",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-3.5-haiku",
        display_name="Claude 3.5 Haiku",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-3.5-sonnet",
        display_name="Claude 3.5 Sonnet",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-3-haiku",
        display_name="Claude 3 Haiku",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-opus-4.1",
        display_name="Claude Opus 4.1",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="anthropic/claude-opus-4",
        display_name="Claude Opus 4",
        provider=LLMProvider.OPENROUTER,
    ),
    # Google Gemini models
    ModelInfo(
        id="google/gemini-3-flash-preview",
        display_name="Gemini 3 Flash Preview",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="google/gemini-3-pro-preview",
        display_name="Gemini 3 Pro Preview",
        provider=LLMProvider.OPENROUTER,
    ),
    # OpenAI via OpenRouter
    ModelInfo(
        id="openai/gpt-5.2",
        display_name="GPT-5.2 (OpenRouter)",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="openai/gpt-4.1",
        display_name="GPT-4.1 (OpenRouter)",
        provider=LLMProvider.OPENROUTER,
    ),
    ModelInfo(
        id="openai/gpt-5.1",
        display_name="GPT-5.1 (OpenRouter)",
        provider=LLMProvider.OPENROUTER,
    ),
    # xAI Grok
    ModelInfo(
        id="x-ai/grok-code-fast-1",
        display_name="Grok Code Fast 1",
        provider=LLMProvider.OPENROUTER,
    ),
]

GATEWAY_MODELS: list[ModelInfo] = [
    # OpenAI via Gateway
    ModelInfo(
        id="gateway/openai:gpt-5",
        display_name="GPT-5 (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
    ModelInfo(
        id="gateway/openai:gpt-4.1",
        display_name="GPT-4.1 (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
    # Anthropic via Gateway
    ModelInfo(
        id="gateway/anthropic:claude-sonnet-4-5",
        display_name="Claude Sonnet 4.5 (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
    ModelInfo(
        id="gateway/anthropic:claude-opus-4-5",
        display_name="Claude Opus 4.5 (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
    ModelInfo(
        id="gateway/anthropic:claude-haiku-4-5",
        display_name="Claude Haiku 4.5 (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
    ModelInfo(
        id="gateway/anthropic:claude-sonnet-4",
        display_name="Claude Sonnet 4 (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
    # Google Vertex via Gateway
    ModelInfo(
        id="gateway/google-vertex:gemini-2.5-flash",
        display_name="Gemini 2.5 Flash (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
    ModelInfo(
        id="gateway/google-vertex:gemini-2.5-pro",
        display_name="Gemini 2.5 Pro (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
    # Groq via Gateway
    ModelInfo(
        id="gateway/groq:llama-3.3-70b-versatile",
        display_name="Llama 3.3 70B (Gateway)",
        provider=LLMProvider.PYDANTIC_AI_GATEWAY,
    ),
]

ALL_MODELS: list[ModelInfo] = OPENAI_MODELS + OPENROUTER_MODELS + GATEWAY_MODELS
_MODEL_BY_ID: dict[str, ModelInfo] = {model.id: model for model in ALL_MODELS}

_PROVIDER_MODELS: dict[LLMProvider, list[ModelInfo]] = {
    LLMProvider.OPENAI: OPENAI_MODELS,
    LLMProvider.OPENROUTER: OPENROUTER_MODELS,
    LLMProvider.PYDANTIC_AI_GATEWAY: GATEWAY_MODELS,
}

DEFAULT_GATEWAY_MODEL_ID = "gateway/anthropic:claude-sonnet-4-5"
DEFAULT_OPENROUTER_MODEL_ID = "anthropic/claude-sonnet-4"
DEFAULT_OPENAI_MODEL_ID = "gpt-4.1"


def get_available_models(
    has_openai: bool = False,
    has_openrouter: bool = False,
    has_gateway: bool = False,
) -> list[ModelInfo]:
    """Get list of available models based on configured API keys.

    Args:
        has_openai: Whether user has OpenAI API key configured.
        has_openrouter: Whether user has OpenRouter API key configured.
        has_gateway: Whether user has Pydantic AI Gateway API key configured.

    Returns:
        List of available models.
    """
    provider_flags = [
        (LLMProvider.OPENAI, has_openai),
        (LLMProvider.OPENROUTER, has_openrouter),
        (LLMProvider.PYDANTIC_AI_GATEWAY, has_gateway),
    ]
    models: list[ModelInfo] = []
    for provider, is_available in provider_flags:
        if is_available:
            models.extend(_PROVIDER_MODELS[provider])
    return models


def get_model_by_id(model_id: str) -> ModelInfo | None:
    """Get model info by ID.

    Args:
        model_id: The model ID to look up.

    Returns:
        ModelInfo if found, None otherwise.
    """
    return _MODEL_BY_ID.get(model_id)


def get_default_model(
    has_openai: bool = False,
    has_openrouter: bool = False,
    has_gateway: bool = False,
) -> ModelInfo | None:
    """Get default model based on available providers.

    Priority: Gateway Claude > OpenRouter Claude > OpenAI GPT

    Args:
        has_openai: Whether user has OpenAI API key configured.
        has_openrouter: Whether user has OpenRouter API key configured.
        has_gateway: Whether user has Pydantic AI Gateway API key configured.

    Returns:
        Default model or None if no providers configured.
    """
    if has_gateway:
        return _MODEL_BY_ID.get(DEFAULT_GATEWAY_MODEL_ID)
    if has_openrouter:
        return _MODEL_BY_ID.get(DEFAULT_OPENROUTER_MODEL_ID)
    if has_openai:
        return _MODEL_BY_ID.get(DEFAULT_OPENAI_MODEL_ID)
    return None
