# Custom Prompts

Define reusable prompt templates for common analysis tasks. Instead of typing the same question repeatedly, save it as a slash command and trigger it with a single click.

## How It Works

1. Create a prompt template in Settings
2. Give it a name (e.g., `/health`, `/errors`, `/slow`)
3. Use it in the chat by typing the slash command or selecting from the menu

<p align="center">
  <img src="../../assets/screenshots/prompts_config.png" alt="Prompts Configuration" width="600">
  <br><em>Create reusable prompt templates in settings</em>
</p>

## Using Prompts

Type `/` in the chat input to see all available prompts:

<p align="center">
  <img src="../../assets/screenshots/prompts_view.png" alt="Slash Commands" width="600">
  <br><em>Quick access to saved prompts via slash commands</em>
</p>

## Example Prompts

| Prompt | Template |
|--------|----------|
| `/health` | *"Give me a health overview: error rate, P95 latency, and request count for the last hour"* |
| `/errors` | *"List all errors from the last 30 minutes grouped by type with count and affected endpoints"* |
| `/slow` | *"Show me the 10 slowest requests in the last hour with their duration and endpoint"* |
| `/llm-cost` | *"What's my LLM token usage and estimated cost for today, broken down by model?"* |

## Benefits

- **Consistency** — Same analysis format every time
- **Speed** — One click instead of typing a complex question
- **Team sharing** — Create standard prompts for your team's workflows

!!! tip "Combine with Span Context"
    Slash commands work with span selection. Select a span, then use `/health` to get a health check scoped to that span's service.

## Next Steps

- [Conversation Memory](conversation-memory.md) — Browse past conversations
- [Natural Language Queries](natural-language.md) — Ask custom questions
