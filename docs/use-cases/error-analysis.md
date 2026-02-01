# Error Analysis

## The Problem

Your application is throwing errors but you're not sure how widespread the issue is. Are these new errors? How often do they occur? Which endpoints are affected? Manually querying Logfire's data to build this picture is tedious and requires knowing the exact SQL.

## How the Assistant Helps

Open the assistant and ask:

> *"Show me all errors from the last hour"*

The assistant will:

1. **Query error spans** from your Logfire data
2. **Group by error type** to show patterns
3. **Display frequency** and affected endpoints
4. **Visualize trends** with auto-generated charts

## Example Interaction

**You:** *"What errors happened in the last 2 hours?"*

**Assistant:**

> Found **23 errors** across 3 error types:
>
> | Error Type | Count | Affected Endpoint |
> |------------|-------|-------------------|
> | `ConnectionError` | 15 | `POST /api/v1/chat` |
> | `TimeoutError` | 6 | `GET /api/v1/projects` |
> | `ValidationError` | 2 | `POST /api/v1/auth/login` |
>
> The `ConnectionError` spike started at 14:23 and correlates with the Redis service restarting. The errors are all from the WebSocket connection handler.

**You:** *"Show me the stack traces for the ConnectionErrors"*

**Assistant:**

> All 15 `ConnectionError` instances share the same stack trace:
>
> ```
> redis.exceptions.ConnectionError: Error while reading from socket
>   at app/services/cache.py:42
>   at app/api/routes/v1/chat.py:118
> ```
>
> This confirms the Redis connection pool was exhausted during the restart window.

## Follow-Up Questions

- *"Are these errors still happening?"*
- *"How does today's error rate compare to yesterday?"*
- *"Which users were affected by the ConnectionErrors?"*

## Tips

!!! tip "Time Windows"
    Be specific about time ranges for better results. *"Errors in the last 15 minutes"* gives you real-time insight, while *"errors this week"* shows trends.

!!! tip "Error Context"
    If you select an error span in Logfire before asking, the assistant will focus on that specific error and its related spans.

## Next Steps

- [Debug Slow Requests](debug-slow-requests.md) — Performance investigation
- [Service Health](service-health.md) — Overall system monitoring
