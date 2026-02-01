# Debug Slow Requests

## The Problem

A request in your application took 5 seconds instead of the expected 200ms. The Logfire trace shows dozens of spans — database queries, HTTP calls, LLM requests, internal processing. Finding the bottleneck manually means clicking through each span, comparing timestamps, and piecing together what happened.

## How the Assistant Helps

Select the slow span in the Logfire dashboard and ask:

> *"Why did this request take so long?"*

The assistant will:

1. **Query the trace** to find all child spans with their durations
2. **Identify the bottleneck** — which span consumed the most time
3. **Generate a breakdown chart** showing time distribution across operations
4. **Explain the cause** in plain language

## Example Interaction

**You:** *"Why did this request take 5.2 seconds?"*

**Assistant:**

> The request was slow due to a database query that took **3.8s** (73% of total time).
>
> Here's the breakdown:
>
> | Operation | Duration | % of Total |
> |-----------|----------|------------|
> | `SELECT * FROM users WHERE...` | 3.8s | 73% |
> | `POST /api/llm/complete` | 1.1s | 21% |
> | Application logic | 0.3s | 6% |
>
> The database query is missing an index on the `email` column. Consider adding: `CREATE INDEX idx_users_email ON users(email);`

## Follow-Up Questions

Once you have the initial analysis, you can dig deeper:

- *"Show me other slow queries in the last hour"*
- *"Is this database query consistently slow?"*
- *"What's the average duration of this endpoint?"*

## Tips

!!! tip "Select the Right Span"
    Select the parent request span for the best overview. If you select a specific child span, the assistant will focus on that operation only.

!!! tip "Time Ranges"
    Ask about patterns over time: *"Has this endpoint gotten slower in the last week?"* to identify regressions.

## Next Steps

- [Error Analysis](error-analysis.md) — Find and understand errors
- [Trace Analysis](trace-analysis.md) — Deep dive into any trace
