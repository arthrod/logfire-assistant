# Span Context

Select any span directly in the Logfire dashboard, and the assistant automatically uses that context to focus its analysis. This is the key integration between the Chrome extension and Logfire.

## How It Works

1. Open the Logfire dashboard in Chrome
2. Navigate to any trace view
3. Click on a span to select it
4. The extension captures the span's `trace_id`, `span_id`, and metadata
5. Ask a question — the assistant uses this context automatically

<p align="center">
  <img src="../../assets/screenshots/span_select.png" alt="Span Selection" width="600">
  <br><em>Select spans directly in the Logfire UI for targeted analysis</em>
</p>

## What Context Is Captured

When you select a span, the assistant receives:

| Field | Description |
|-------|-------------|
| `trace_id` | The full trace identifier |
| `span_id` | The specific span within the trace |
| `span_name` | The operation name |
| `start_timestamp` | When the span started |
| `duration` | How long the span took |

## Example Usage

**Select a span** in the Logfire trace view, then ask:

- *"What happened here?"* — Full context analysis of the selected span
- *"Why was this slow?"* — Performance breakdown of the span and its children
- *"What was the input/output?"* — Data flowing through the selected operation
- *"Show me related spans"* — Other spans in the same trace

## Without Span Context

You can also use the assistant without selecting a span. In this case, questions apply to the entire project:

- *"Show me all errors today"* — Project-wide error analysis
- *"What's my P95 latency?"* — Overall performance metrics

!!! tip "Parent vs. Child Spans"
    Selecting a parent span gives a broader view (entire request). Selecting a child span focuses on a specific operation (one database query, one LLM call).

## Next Steps

- [Natural Language Queries](natural-language.md) — Ask questions in plain English
- [Multi-Project Support](multi-project.md) — Switch between projects
