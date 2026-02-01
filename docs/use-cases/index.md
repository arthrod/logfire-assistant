# Use Cases

Logfire AI Assistant helps you debug and understand your applications faster. Here are the most common scenarios where it shines.

## Debugging & Performance

| Use Case | What You Ask | What You Get |
|----------|-------------|--------------|
| [**Debug Slow Requests**](debug-slow-requests.md) | *"Why did this request take so long?"* | Span-by-span breakdown with timing analysis |
| [**Error Analysis**](error-analysis.md) | *"Show me all errors from today"* | Error patterns, frequencies, and root causes |

## Observability & Monitoring

| Use Case | What You Ask | What You Get |
|----------|-------------|--------------|
| [**LLM Usage & Costs**](llm-usage.md) | *"What are my token usage stats?"* | Token counts, model costs, and usage trends |
| [**Trace Analysis**](trace-analysis.md) | *"What happened in this trace?"* | Full trace walkthrough with span details |
| [**Service Health**](service-health.md) | *"Give me a health overview"* | Error rates, latency percentiles, throughput |

## How It Works

Every use case follows the same pattern:

1. **You ask a question** in plain English
2. **The AI generates SQL** tailored to Logfire's data model
3. **Results are displayed** as tables, charts, or narrative answers
4. **You can drill deeper** with follow-up questions

!!! tip "Span Context"
    For the best results, select a span in the Logfire dashboard before asking your question. The assistant will use that context to narrow down the analysis.

## Next Steps

- [Getting Started](../getting-started.md) — Set up the tool
- [Features](../features/index.md) — Explore all capabilities
