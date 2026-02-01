# Logfire AI Assistant

<p align="center">
  <em>AI-Powered Debugging and Analysis for Pydantic Logfire</em>
  <br>
  <sub>Built by <a href="https://vstorm.co/">Vstorm</a> — AI tooling for modern development teams</sub>
</p>

<p align="center">
  <a href="https://www.python.org/downloads/"><img src="https://img.shields.io/badge/python-3.11+-blue.svg?logo=python&logoColor=white" alt="Python 3.11+"></a>
  <a href="https://github.com/pydantic/pydantic-ai"><img src="https://img.shields.io/badge/PydanticAI-E92063?logo=pydantic&logoColor=white" alt="PydanticAI"></a>
  <a href="https://logfire.pydantic.dev"><img src="https://img.shields.io/badge/Logfire-E92063?logo=pydantic&logoColor=white" alt="Logfire"></a>
  <a href="https://fastapi.tiangolo.com"><img src="https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white" alt="FastAPI"></a>
  <a href="https://www.postgresql.org"><img src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL"></a>
  <a href="https://redis.io"><img src="https://img.shields.io/badge/Redis-DC382D?logo=redis&logoColor=white" alt="Redis"></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black" alt="React"></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript"></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/license-MIT-green" alt="License"></a>
</p>

---

**Logfire AI Assistant by Vstorm** is an AI-powered tool that helps you debug, analyze, and understand your applications using [Pydantic Logfire](https://logfire.pydantic.dev). Ask questions in plain English, get instant answers with SQL queries and visualizations.

<p align="center">
  <img src="assets/screenshots/demo.gif" alt="Logfire AI Assistant Demo" width="600">
  <br><em>Ask questions in natural language, get SQL queries and visualizations</em>
</p>

## Why Use It?

Debugging AI agents and complex applications is hard:

- **Long traces** — Agents generate many spans across multiple tool calls and LLM requests
- **Complex prompts** — System prompts can be lengthy, making it hard to spot issues
- **Multi-turn conversations** — Understanding what happened requires looking across entire interaction histories

Logfire AI Assistant acts as your **AI debugging partner** — it understands agent architectures, recognizes failure patterns, and helps you ship better software faster.

## What Can You Do?

| Use Case | Example Question |
|----------|-----------------|
| **Debug Slow Requests** | *"Why did this request take so long?"* |
| **Analyze Errors** | *"Show me all errors from the last hour"* |
| **Track LLM Costs** | *"What are my token usage stats today?"* |
| **Investigate Traces** | *"What happened in this trace?"* |
| **Monitor Health** | *"Give me a health overview of this service"* |

[:octicons-arrow-right-24: Explore all use cases](use-cases/index.md)

## Key Features

| Feature | Description |
|---------|-------------|
| **Natural Language Queries** | Ask about your app's behavior in plain English |
| **SQL Query Generation** | AI translates questions into SQL against Logfire data |
| **Auto Visualizations** | Automatically generate charts from query results |
| **Span Context** | Select spans in Logfire and ask "what happened here?" |
| **Multi-Project Support** | Switch between different Logfire projects seamlessly |
| **Custom Prompts** | Define reusable prompts for common analysis tasks |
| **Real-time Streaming** | Responses stream via WebSocket as they're generated |
| **Conversation Memory** | Search across conversation history for past insights |

[:octicons-arrow-right-24: Explore all features](features/index.md)

## How It Works

```
You: "Why did this request take so long?"
                    |
                    v
+----------------------------------------------------------+
|  Chrome Extension                                        |
|  - Captures span context (trace_id, span_id)             |
|  - Sends question via WebSocket                          |
+----------------------------------------------------------+
                    |
                    v
+----------------------------------------------------------+
|  AI Agent (PydanticAI)                                   |
|  - Analyzes question + context                           |
|  - Generates SQL query                                   |
|  - Executes against Logfire API                          |
|  - Creates visualization if needed                       |
+----------------------------------------------------------+
                    |
                    v
Answer: "The database query on line 42 took 3.2s due to
        missing index on user_id column. Here's the
        breakdown chart..."
```

## Next Steps

- [Getting Started](getting-started.md) — Set up the backend and Chrome extension
- [Use Cases](use-cases/index.md) — See what problems this tool solves
- [Features](features/index.md) — Explore all capabilities
- [Screenshots](screenshots/index.md) — See the full interface
