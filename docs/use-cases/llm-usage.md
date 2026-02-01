# LLM Usage & Costs

## The Problem

Your application uses LLM calls, but you have no visibility into how many tokens you're consuming, which models cost the most, or whether prompt sizes are growing over time. Logfire captures this data in spans, but extracting meaningful cost analysis requires complex SQL queries.

## How the Assistant Helps

Open the assistant and ask:

> *"What are my LLM token usage stats today?"*

The assistant will:

1. **Query LLM-related spans** from your Logfire data
2. **Aggregate token counts** across input/output
3. **Break down by model** to show cost distribution
4. **Generate charts** showing usage over time

## Example Interaction

**You:** *"What's my LLM usage for the last 24 hours?"*

**Assistant:**

> Here's your LLM usage summary for the past 24 hours:
>
> | Model | Requests | Input Tokens | Output Tokens | Est. Cost |
> |-------|----------|-------------|---------------|-----------|
> | `gpt-4o` | 342 | 1.2M | 180K | ~$8.40 |
> | `gpt-4o-mini` | 1,205 | 890K | 320K | ~$0.95 |
> | `claude-3-5-sonnet` | 89 | 410K | 95K | ~$2.85 |
>
> Total estimated cost: **~$12.20**
>
> The `gpt-4o` calls are concentrated in the assistant agent, while `gpt-4o-mini` handles classification tasks.

**You:** *"Which prompts use the most tokens?"*

**Assistant:**

> Top 3 prompts by input token count:
>
> 1. **Agent system prompt** — avg 3,200 tokens/call (called 342 times)
> 2. **Classification prompt** — avg 740 tokens/call (called 1,205 times)
> 3. **Summary prompt** — avg 4,600 tokens/call (called 89 times)
>
> The summary prompt has the highest per-call token usage. Consider trimming the context window or using a smaller model for this task.

## Follow-Up Questions

- *"How does this week's usage compare to last week?"*
- *"Which endpoints trigger the most LLM calls?"*
- *"Show me the longest running LLM calls"*

## Tips

!!! tip "Cost Optimization"
    Ask *"Which LLM calls could use a cheaper model?"* to identify calls where a smaller model might work just as well.

!!! tip "Anomaly Detection"
    Ask *"Were there any unusual spikes in LLM usage today?"* to catch runaway loops or unexpected traffic.

## Next Steps

- [Debug Slow Requests](debug-slow-requests.md) — LLM calls are often the slowest part
- [Trace Analysis](trace-analysis.md) — See LLM calls in context
