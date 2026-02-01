# Getting Help

## Documentation

This documentation is your primary resource. Use the search bar (press `/` or `s`) to find specific topics.

## GitHub Issues

For bugs, feature requests, or questions:

[:fontawesome-brands-github: Open an Issue](https://github.com/vstorm-co/logfire-assistant/issues){ .md-button }

### Before Opening an Issue

1. **Search existing issues** — Your problem may already be reported
2. **Check the docs** — The answer might be here
3. **Prepare a minimal example** — Help us reproduce the issue

### Bug Report Template

```markdown
## Description
[Clear description of the bug]

## Steps to Reproduce
1. Open Logfire dashboard...
2. Select a span...
3. Ask the assistant...
4. Observe error...

## Expected Behavior
[What you expected to happen]

## Actual Behavior
[What actually happened]

## Environment
- Browser: Chrome XX
- Backend version: [commit hash]
- OS: [e.g., macOS 14.0]
```

## Related Projects

### Pydantic Logfire

Logfire AI Assistant is built to work with Pydantic Logfire:

- [Pydantic Logfire Documentation](https://logfire.pydantic.dev/)
- [Pydantic Logfire GitHub](https://github.com/pydantic/logfire)

### Pydantic AI

The AI agent is powered by Pydantic AI:

- [Pydantic AI Documentation](https://ai.pydantic.dev/)
- [Pydantic AI GitHub](https://github.com/pydantic/pydantic-ai)

## FAQ

### What is Pydantic Logfire?

[Pydantic Logfire](https://logfire.pydantic.dev) is an observability platform from the Pydantic team. It captures traces, spans, and logs from your Python applications using OpenTelemetry.

### Do I need a Logfire account?

Yes. You need a [Pydantic Logfire](https://logfire.pydantic.dev) account with at least one project that's sending data. The assistant queries your Logfire data to answer questions.

### Which LLM providers are supported?

The assistant supports multiple providers through Pydantic AI:

- OpenAI (GPT-4, GPT-4o)
- Anthropic (Claude)
- Google (Gemini)

You can switch between models in the extension settings.

### Can I use this with my own Logfire projects?

Yes. The extension supports multiple Logfire projects. You can switch between them in the sidebar settings.

### Is my data sent to third parties?

Your Logfire data is queried through the Logfire API. The AI agent sends the query results to your configured LLM provider to generate answers. No data is stored externally beyond what the LLM provider processes.

### Can I self-host everything?

Yes. The backend is a standard FastAPI application. You need PostgreSQL, Redis, and a configured LLM API key. See [Getting Started](getting-started.md) for setup instructions.
