# Features

Logfire AI Assistant provides a complete toolkit for understanding your application's behavior through Pydantic Logfire.

## Core Capabilities

| Feature | Description |
|---------|-------------|
| [**Natural Language Queries**](natural-language.md) | Ask questions in plain English, get SQL queries and answers |
| [**Auto Visualizations**](visualizations.md) | Charts and tables generated automatically from query results |
| [**Span Context**](span-context.md) | Select spans in Logfire and ask "what happened here?" |

## Productivity

| Feature | Description |
|---------|-------------|
| [**Multi-Project Support**](multi-project.md) | Switch between Logfire projects without leaving the sidebar |
| [**Custom Prompts**](custom-prompts.md) | Save and reuse prompt templates for common tasks |
| [**Conversation Memory**](conversation-memory.md) | Browse history and search across past conversations |

## Technical

| Feature | Description |
|---------|-------------|
| **Real-time Streaming** | Responses stream via WebSocket as they're generated |
| **JWT Authentication** | Secure access with token-based auth |
| **Multiple LLM Providers** | Choose from OpenAI, Anthropic, Google, and more |

## Architecture Overview

```
+-------------------------------------------------------------+
|                    Chrome Extension                           |
|  +------------------+  +---------------------------------+   |
|  | Content Script   |  |         Sidebar Panel           |   |
|  | (Logfire page)   |  |  - Chat interface               |   |
|  | - Span selector  |  |  - Project switcher             |   |
|  | - Context grab   |  |  - Settings & prompts           |   |
|  +--------+---------+  +---------------+-----------------+   |
+-----------|-----------------------------|--------------------+
            |                             |
            |      WebSocket              |
            +-------------+---------------+
                          v
+-------------------------------------------------------------+
|                      Backend (FastAPI)                        |
|  +--------------+  +-------------+  +--------------------+   |
|  |  API Routes  |  |  Services   |  |   AI Agent         |   |
|  |  /api/v1/*   |--|             |--|   (PydanticAI)     |   |
|  +--------------+  +-------------+  +--------+-----------+   |
|                                              |               |
|  +----------------+  +--------------+  +-----v-----------+   |
|  |  PostgreSQL    |  |    Redis     |  |  Logfire API    |   |
|  |  (users,       |  |  (cache,     |  |  (query data)   |   |
|  |  conversations)|  |  rate limit) |  +-----------------+   |
|  +----------------+  +--------------+                        |
+-------------------------------------------------------------+
```

## Next Steps

- [Use Cases](../use-cases/index.md) — See these features in action
- [Getting Started](../getting-started.md) — Set up the tool
