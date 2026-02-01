# Service Health

## The Problem

You want a quick overview of how your application is performing. What's the error rate? Are there latency spikes? Is throughput normal? Getting this from raw Logfire data means writing multiple SQL queries, aggregating results, and mentally combining them into a picture.

## How the Assistant Helps

Open the assistant and ask:

> *"Give me a health overview of this service"*

The assistant will:

1. **Query key metrics** — error rates, latency percentiles, request counts
2. **Compare with baselines** — how does now compare to the norm
3. **Generate visualizations** — charts for quick understanding
4. **Flag anomalies** — anything that looks unusual

## Example Interaction

**You:** *"How is the service doing in the last hour?"*

**Assistant:**

> Service health summary for the last hour:
>
> | Metric | Value | Status |
> |--------|-------|--------|
> | Total requests | 1,247 | Normal |
> | Error rate | 1.8% | Normal (avg: 1.5%) |
> | P50 latency | 120ms | Normal |
> | P95 latency | 890ms | Elevated (avg: 450ms) |
> | P99 latency | 3.2s | High |
>
> The P95 latency is elevated. The slow requests are concentrated on the `/api/v1/chat` endpoint, where LLM response times have increased.

**You:** *"What's causing the elevated P95?"*

**Assistant:**

> The P95 increase is caused by 37 requests to the chat endpoint where the LLM call exceeded 2 seconds:
>
> - 28 of these used `gpt-4o` (avg response: 2.8s)
> - 9 used `claude-3-5-sonnet` (avg response: 2.1s)
>
> This started approximately 45 minutes ago. The input token counts for these requests are 2-3x higher than average, suggesting longer conversation histories are being sent.

## Follow-Up Questions

- *"How does today compare to yesterday?"*
- *"Which endpoints have the highest error rate?"*
- *"Show me throughput trends for the last week"*
- *"Are there any endpoints with increasing latency?"*

## Tips

!!! tip "Regular Check-Ins"
    Create a custom prompt like *"/health"* to quickly run your standard health check without typing the full question each time.

!!! tip "Before Deployments"
    Ask for a health snapshot before and after deployments to catch regressions early.

## Next Steps

- [Error Analysis](error-analysis.md) — Dig into specific errors
- [Debug Slow Requests](debug-slow-requests.md) — Investigate latency issues
