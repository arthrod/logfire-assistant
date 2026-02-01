# Trace Analysis

## The Problem

A user reports a bug. You have their trace ID, but the trace contains 40+ spans across multiple services. Reading through each span to understand the flow — what was called, in what order, what data was passed — is time-consuming and error-prone.

## How the Assistant Helps

Select a span in the Logfire dashboard and ask:

> *"What happened in this trace?"*

The assistant will:

1. **Load all spans** in the trace
2. **Reconstruct the flow** in chronological order
3. **Identify anomalies** — errors, retries, unusual durations
4. **Summarize the story** in plain language

## Example Interaction

**You:** *"Walk me through what happened in this trace"*

**Assistant:**

> Here's what happened in trace `abc123`:
>
> 1. **User sent a chat message** via WebSocket at 14:23:01
> 2. **Auth middleware** validated JWT token (2ms)
> 3. **Agent started processing** — loaded conversation history from PostgreSQL (45ms)
> 4. **First LLM call** to `gpt-4o` with system prompt + user message (1.2s)
> 5. **Agent decided to query Logfire** — generated SQL query
> 6. **Logfire API call** executed the SQL query (340ms)
> 7. **Second LLM call** to `gpt-4o` with query results (890ms)
> 8. **Response streamed** back to the user via WebSocket
>
> Total trace duration: **2.5s**
>
> No errors found. The two LLM calls account for 84% of the total time.

**You:** *"What SQL query did the agent generate?"*

**Assistant:**

> The agent generated this SQL:
>
> ```sql
> SELECT span_name, duration, status_code
> FROM records
> WHERE trace_id = 'xyz789'
> ORDER BY start_timestamp
> LIMIT 100
> ```
>
> It returned 23 rows covering the user's previous request trace.

## Follow-Up Questions

- *"Were there any retries in this trace?"*
- *"What was the system prompt used in the LLM call?"*
- *"Compare this trace with the previous one from the same user"*

## Tips

!!! tip "Start with the Parent Span"
    Select the top-level span for a full trace overview. Select a child span to focus on a specific operation.

!!! tip "Agent Traces"
    For AI agent applications, ask *"How many tool calls did the agent make?"* to understand agent behavior patterns.

## Next Steps

- [Debug Slow Requests](debug-slow-requests.md) — When a trace reveals performance issues
- [Error Analysis](error-analysis.md) — When a trace contains errors
