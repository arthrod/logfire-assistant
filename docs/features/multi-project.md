# Multi-Project Support

Switch between different Logfire projects without leaving the assistant sidebar. Useful when you manage multiple services or environments.

## How It Works

The assistant supports connecting to multiple Logfire projects. Each project has its own:

- **Logfire read token** — for querying data
- **Conversation history** — separate per project
- **Configuration** — independent settings

<p align="center">
  <img src="../../assets/screenshots/projects.png" alt="Project Switcher" width="600">
  <br><em>Switch between Logfire projects in the sidebar</em>
</p>

## Adding a Project

1. Open the assistant sidebar
2. Go to **Settings**
3. Add a new project with:
    - Project name
    - Logfire read token (from Logfire dashboard settings)

## Switching Projects

Click the project name in the sidebar header to switch. The assistant will:

- Load the selected project's configuration
- Display that project's conversation history
- Query data from that project's Logfire instance

## Use Cases

| Scenario | Example |
|----------|---------|
| **Multiple services** | Switch between `api-service`, `worker-service`, `web-frontend` |
| **Environments** | Compare `production` vs `staging` data |
| **Team projects** | Access different team members' Logfire projects |

!!! tip "Project Memory"
    Each project maintains its own conversation history. Insights from one project don't leak into another.

## Next Steps

- [Custom Prompts](custom-prompts.md) — Save reusable analysis templates
- [Conversation Memory](conversation-memory.md) — Browse past conversations
