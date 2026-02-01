# Natural Language Queries

Ask questions about your application in plain English. The AI agent translates your questions into SQL queries against Logfire's data model and returns structured answers.

## How It Works

1. You type a question in the chat sidebar
2. The AI agent analyzes your question and any selected span context
3. It generates a SQL query tailored to Logfire's data schema
4. The query executes against the Logfire API
5. Results are returned as tables, charts, or narrative answers

## Example Questions

| Category | Example |
|----------|---------|
| **Performance** | *"What are the slowest endpoints in the last hour?"* |
| **Errors** | *"How many 500 errors happened today?"* |
| **Traces** | *"Walk me through this trace step by step"* |
| **LLM** | *"How many tokens did the agent use per request?"* |
| **Patterns** | *"Is this error happening more frequently this week?"* |

## SQL Query Visibility

Every answer includes the SQL query that was generated. You can view it to:

- **Verify** the query is correct
- **Learn** Logfire's data model
- **Modify** the query for custom analysis

<p align="center">
  <img src="../../assets/screenshots/sql_query_view.png" alt="SQL Query View" width="600">
  <br><em>View the generated SQL query behind every answer</em>
</p>

## Context Awareness

The assistant uses context from:

- **Selected spans** — trace_id, span_id, and metadata from the Logfire UI
- **Conversation history** — previous questions and answers in the current session
- **Project settings** — which Logfire project you're querying

!!! tip "Better Questions"
    Be specific about time ranges and metrics. *"Show me errors from the last 30 minutes"* gives better results than *"show me errors"*.

## Next Steps

- [Auto Visualizations](visualizations.md) — Charts from query results
- [Span Context](span-context.md) — Using span selection for targeted analysis
