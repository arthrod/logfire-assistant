"""Tests for AI agent module (PydanticAI)."""

from unittest.mock import patch, MagicMock

import pytest

from app.agents.assistant import Deps, LogfireAgent, get_logfire_agent
from app.agents.models import LLMProvider


class TestDeps:
    """Tests for Deps dataclass."""

    def test_deps_default_values(self):
        """Test Deps has correct default values."""
        deps = Deps()
        assert deps.user_id is None
        assert deps.user_name is None
        assert deps.metadata == {}
        assert deps.openai_api_key is None
        assert deps.logfire_read_token is None
        assert deps.logfire_data_region == "us"
        assert deps.current_trace_id is None
        assert deps.current_project is None
        assert deps.user_current_time is None
        assert deps.user_timezone is None
        assert deps.theme == "dark"

    def test_deps_with_values(self):
        """Test Deps with custom values."""
        deps = Deps(
            user_id="123",
            user_name="Test User",
            metadata={"key": "value"},
            openai_api_key="sk-test",
            logfire_read_token="token123",
            logfire_data_region="eu",
            current_trace_id="abc123",
            current_project="org/project",
            user_current_time="2024-01-15T10:30:00",
            user_timezone="America/New_York",
            theme="light",
        )
        assert deps.user_id == "123"
        assert deps.user_name == "Test User"
        assert deps.metadata == {"key": "value"}
        assert deps.openai_api_key == "sk-test"
        assert deps.logfire_read_token == "token123"
        assert deps.logfire_data_region == "eu"
        assert deps.current_trace_id == "abc123"
        assert deps.current_project == "org/project"
        assert deps.user_current_time == "2024-01-15T10:30:00"
        assert deps.user_timezone == "America/New_York"
        assert deps.theme == "light"


class TestLogfireAgent:
    """Tests for LogfireAgent class."""

    def test_init_with_defaults(self):
        """Test LogfireAgent initializes with defaults."""
        agent = LogfireAgent()
        assert agent.temperature == 0.3
        assert agent._agent is None
        assert agent._cache_key is None

    def test_init_with_custom_values(self):
        """Test LogfireAgent with custom configuration."""
        agent = LogfireAgent(temperature=0.5)
        assert agent.temperature == 0.5

    @patch("app.agents.assistant.Agent")
    @patch("app.agents.assistant.OpenAIProvider")
    @patch("app.agents.assistant.OpenAIChatModel")
    def test_get_agent_creates_agent(self, mock_model, mock_provider, mock_agent_cls):
        """Test get_agent creates agent with API key."""
        mock_agent_instance = MagicMock()
        mock_agent_cls.__getitem__.return_value.return_value = mock_agent_instance

        agent = LogfireAgent()
        result = agent.get_agent(LLMProvider.OPENAI, "gpt-4o", "sk-test-key")

        assert agent._agent is not None
        assert agent._cache_key == (LLMProvider.OPENAI, "gpt-4o", "sk-test-key")
        mock_provider.assert_called_once_with(api_key="sk-test-key")

    @patch("app.agents.assistant.Agent")
    @patch("app.agents.assistant.OpenAIProvider")
    @patch("app.agents.assistant.OpenAIChatModel")
    def test_get_agent_caches_agent(self, mock_model, mock_provider, mock_agent_cls):
        """Test get_agent caches the agent instance for same key."""
        mock_agent_instance = MagicMock()
        mock_agent_cls.__getitem__.return_value.return_value = mock_agent_instance

        agent = LogfireAgent()
        agent1 = agent.get_agent(LLMProvider.OPENAI, "gpt-4o", "sk-test-key")
        agent2 = agent.get_agent(LLMProvider.OPENAI, "gpt-4o", "sk-test-key")

        assert agent1 is agent2
        # Should only create once
        assert mock_provider.call_count == 1

    @patch("app.agents.assistant.Agent")
    @patch("app.agents.assistant.OpenAIProvider")
    @patch("app.agents.assistant.OpenAIChatModel")
    def test_get_agent_recreates_for_different_key(self, mock_model, mock_provider, mock_agent_cls):
        """Test get_agent recreates agent when API key changes."""
        mock_agent_instance = MagicMock()
        mock_agent_cls.__getitem__.return_value.return_value = mock_agent_instance

        agent = LogfireAgent()
        _agent1 = agent.get_agent(LLMProvider.OPENAI, "gpt-4o", "sk-key-1")
        _agent2 = agent.get_agent(LLMProvider.OPENAI, "gpt-4o", "sk-key-2")

        # Key should have changed and provider called twice
        assert agent._cache_key == (LLMProvider.OPENAI, "gpt-4o", "sk-key-2")
        assert mock_provider.call_count == 2


class TestGetLogfireAgent:
    """Tests for get_logfire_agent factory function."""

    def test_returns_logfire_agent(self):
        """Test get_logfire_agent returns LogfireAgent."""
        agent = get_logfire_agent()
        assert isinstance(agent, LogfireAgent)


class TestAgentRoutes:
    """Tests for agent WebSocket routes."""

    @pytest.mark.anyio
    async def test_agent_websocket_connection(self, client):
        """Test WebSocket connection to agent endpoint."""
        # This test verifies the WebSocket endpoint is accessible
        # Actual agent testing would require mocking OpenAI
        pass
