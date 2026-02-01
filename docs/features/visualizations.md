# Auto Visualizations

The assistant automatically generates charts and visualizations when the data lends itself to visual representation. No configuration needed — the AI decides when a chart would be more useful than a table.

## How It Works

When the assistant detects that query results would benefit from visualization, it automatically:

1. **Analyzes the result structure** — time series, categories, distributions
2. **Selects the right chart type** — bar, line, pie, or scatter
3. **Renders the chart** inline in the chat

## Chart Types

| Data Pattern | Chart Type | Example Question |
|-------------|-----------|-----------------|
| Values over time | Line chart | *"Show me request count per hour"* |
| Category comparison | Bar chart | *"Which endpoints have the most errors?"* |
| Distribution | Pie chart | *"Break down requests by status code"* |
| Correlation | Scatter plot | *"Plot duration vs. token count"* |

## Example

<p align="center">
  <img src="../../assets/screenshots/chart_view.png" alt="Auto-generated Chart" width="600">
  <br><em>Charts are generated automatically when the data fits a visual pattern</em>
</p>

## Alongside Tables

Charts don't replace tabular data — they complement it. The assistant will show both when appropriate:

<p align="center">
  <img src="../../assets/screenshots/chat_with_results.png" alt="Results with Table" width="600">
  <br><em>Answers include both data tables and narrative explanations</em>
</p>

!!! tip "Request Charts Explicitly"
    If the assistant shows a table but you'd prefer a chart, ask: *"Can you show that as a chart?"*

## Next Steps

- [Natural Language Queries](natural-language.md) — How questions become answers
- [Span Context](span-context.md) — Targeted analysis with span selection
