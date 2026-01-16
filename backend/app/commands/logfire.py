import asyncio
import json
import os

import click

from app.commands import command, error, info, success, warning
from app.services.logfire import LogfireService


def get_logfire_service() -> LogfireService:
    """Get LogfireService with token from env."""
    token = os.environ.get("LOGFIRE_READ_TOKEN")
    if not token:
        raise click.ClickException(
            "LOGFIRE_READ_TOKEN env variable is required.\n"
            "Set it with: export LOGFIRE_READ_TOKEN=your-token"
        )
    region = os.environ.get("LOGFIRE_DATA_REGION", "us")
    return LogfireService(read_token=token, data_region=region)


def run_query(sql: str, limit: int = 100) -> list[dict]:
    """Run SQL query and return results."""
    service = get_logfire_service()
    return asyncio.run(service.query_json(sql, limit=limit))


def print_json(data, indent: int = 2):
    """Pretty print JSON data."""
    click.echo(json.dumps(data, indent=indent, default=str))


def print_table(rows: list[dict], columns: list[str] | None = None):
    """Print data as a simple table."""
    if not rows:
        warning("No data found.")
        return

    if columns is None:
        columns = list(rows[0].keys())

    # Calculate column widths
    widths = {col: len(col) for col in columns}
    for row in rows:
        for col in columns:
            val = str(row.get(col, ""))[:50]  # Truncate long values
            widths[col] = max(widths[col], len(val))

    # Print header
    header = " | ".join(col.ljust(widths[col]) for col in columns)
    click.echo(header)
    click.echo("-" * len(header))

    # Print rows
    for row in rows:
        line = " | ".join(str(row.get(col, ""))[:50].ljust(widths[col]) for col in columns)
        click.echo(line)


@command("logfire-traces", help="Explore traces - show recent traces with span counts")
@click.option("--limit", "-l", default=10, help="Number of traces to show")
@click.option("--hours", "-h", default=1, help="Look back N hours")
def logfire_traces(limit: int, hours: int) -> None:
    """
    Show recent traces with their span counts.

    A trace represents a complete request/operation flow.
    Each trace contains multiple spans (individual operations).

    Example:
        project cmd logfire-traces --limit 5 --hours 6
    """
    info(f"Fetching last {limit} traces from the past {hours} hour(s)...\n")

    sql = f"""
    SELECT
        trace_id,
        MIN(start_timestamp) as started_at,
        MAX(end_timestamp) as ended_at,
        COUNT(*) as span_count,
        COUNT(DISTINCT span_name) as unique_operations,
        SUM(CASE WHEN is_exception THEN 1 ELSE 0 END) as error_count,
        MAX(service_name) as service
    FROM records
    WHERE start_timestamp >= now() - INTERVAL '{hours} hours'
    GROUP BY trace_id
    ORDER BY started_at DESC
    LIMIT {limit}
    """

    try:
        data = run_query(sql)
        if not data:
            warning("No traces found in the specified time range.")
            return

        info("TRACES (each trace_id represents one complete request/operation):\n")
        print_table(
            data,
            columns=[
                "trace_id",
                "started_at",
                "span_count",
                "unique_operations",
                "error_count",
                "service",
            ],
        )

        info(f"\n📊 Found {len(data)} traces")
        total_spans = sum(r.get("span_count", 0) for r in data)
        info(f"📈 Total spans across all traces: {total_spans}")

        success("\n✓ Use 'logfire-spans --trace <trace_id>' to see spans within a trace")

    except Exception as e:
        error(f"Query failed: {e}")


@command("logfire-spans", help="Show spans within a trace")
@click.option("--trace", "-t", required=True, help="Trace ID to explore")
@click.option("--json", "as_json", is_flag=True, help="Output as JSON")
def logfire_spans(trace: str, as_json: bool) -> None:
    """
    Show all spans within a specific trace.

    A span is a single operation within a trace (e.g., API call, DB query, LLM call).
    Spans have parent-child relationships forming a tree structure.

    Example:
        project cmd logfire-spans --trace abc123def456...
    """
    info(f"Fetching spans for trace: {trace[:16]}...\n")

    sql = f"""
    SELECT
        span_id,
        parent_span_id,
        span_name,
        level,
        duration,
        is_exception,
        exception_type,
        start_timestamp,
        service_name
    FROM records
    WHERE trace_id = '{trace}'
    ORDER BY start_timestamp ASC
    """

    try:
        data = run_query(sql, limit=500)
        if not data:
            warning(f"No spans found for trace: {trace}")
            return

        if as_json:
            print_json(data)
            return

        info("SPANS (operations within this trace):\n")

        # Show hierarchy
        root_spans = [s for s in data if not s.get("parent_span_id")]
        child_spans = [s for s in data if s.get("parent_span_id")]

        info(f"Root spans: {len(root_spans)}")
        info(f"Child spans: {len(child_spans)}")
        info("")

        # Print table
        print_table(
            data,
            columns=["span_id", "parent_span_id", "span_name", "duration", "is_exception", "level"],
        )

        # Summary
        total_duration = sum(float(s.get("duration", 0) or 0) for s in data)
        errors = [s for s in data if s.get("is_exception")]

        info(f"\n📊 Total spans: {len(data)}")
        info(f"⏱️  Total duration: {total_duration:.3f}s")
        if errors:
            warning(f"❌ Errors: {len(errors)}")
            for err in errors[:3]:
                warning(f"   - {err.get('exception_type')}: {err.get('span_name')}")

        success("\n✓ trace_id = groups related operations")
        success("✓ span_id = identifies individual operation")
        success("✓ parent_span_id = creates the hierarchy")

    except Exception as e:
        error(f"Query failed: {e}")


@command("logfire-explain", help="Explain trace_id vs span_id with examples")
def logfire_explain() -> None:
    """
    Explain the difference between trace_id and span_id with real examples.
    """
    info("=" * 60)
    info("TRACE vs SPAN - Understanding OpenTelemetry Structure")
    info("=" * 60)

    info("""
📦 TRACE (trace_id)
   - Represents ONE complete request/operation from start to finish
   - Example: A user clicking "Submit" triggers an API call
   - All operations related to that request share the same trace_id
   - 32-character hex string (e.g., "a1b2c3d4e5f6...")

🔹 SPAN (span_id)
   - Represents ONE individual operation within a trace
   - Example: Database query, LLM API call, file read
   - Each span has its own span_id (16-character hex)
   - Spans have parent-child relationships (parent_span_id)

📊 EXAMPLE STRUCTURE:
""")

    click.echo("""
    trace_id: a1b2c3d4e5f6...
    │
    ├── span_id: 1111 (root) - "POST /api/chat"
    │   │
    │   ├── span_id: 2222 - "validate_input"
    │   │
    │   ├── span_id: 3333 - "query_database"
    │   │   │
    │   │   └── span_id: 4444 - "pg_query"
    │   │
    │   └── span_id: 5555 - "call_openai"
    │       │
    │       └── span_id: 6666 - "HTTP POST api.openai.com"
    │
    └── Total: 1 trace, 6 spans
    """)

    info("\n🔍 KEY RELATIONSHIPS:")
    info("   - All spans in a trace share the same trace_id")
    info("   - parent_span_id links child to parent span")
    info("   - Root span has parent_span_id = NULL")

    info("\n📝 SQL EXAMPLES:")
    click.echo("""
    -- Get all spans for a trace
    SELECT * FROM records WHERE trace_id = 'abc123...'

    -- Get root spans only (entry points)
    SELECT * FROM records WHERE parent_span_id IS NULL

    -- Count spans per trace
    SELECT trace_id, COUNT(*) as span_count
    FROM records
    GROUP BY trace_id
    """)

    success("\n✓ Run 'logfire-traces' to see real traces")
    success("✓ Run 'logfire-spans --trace <id>' to explore a trace")


@command("logfire-query", help="Run raw SQL query against Logfire")
@click.argument("sql")
@click.option("--limit", "-l", default=100, help="Max rows to return")
@click.option("--json", "as_json", is_flag=True, help="Output as JSON")
def logfire_query(sql: str, limit: int, as_json: bool) -> None:
    """
    Run a raw SQL query against Logfire.

    Example:
        project cmd logfire-query "SELECT * FROM records LIMIT 5"
        project cmd logfire-query "SELECT DISTINCT span_name FROM records" --json
    """
    info(f"Running query (limit={limit})...\n")

    try:
        data = run_query(sql, limit=limit)

        if as_json:
            print_json(data)
        else:
            print_table(data)
            info(f"\n📊 Returned {len(data)} rows")

    except Exception as e:
        error(f"Query failed: {e}")


@command("logfire-schema", help="Show available columns in records table")
def logfire_schema() -> None:
    """
    Show the schema of the records table with descriptions.
    """
    info("=" * 60)
    info("RECORDS TABLE SCHEMA")
    info("=" * 60)

    schema = """
📋 IDENTIFICATION
   trace_id          - 32-char hex, groups related spans
   span_id           - 16-char hex, unique span identifier
   parent_span_id    - Links to parent span (NULL for root)

📝 CONTENT
   span_name         - Operation name (e.g., "POST /api/chat")
   message           - Log message or span description
   level             - Log level: trace/debug/info/warn/error

⏱️  TIMING
   start_timestamp   - When span started (UTC)
   end_timestamp     - When span ended (UTC)
   duration          - Duration in seconds (float)

❌ ERRORS
   is_exception      - Boolean, true if error occurred
   exception_type    - Exception class name
   exception_message - Error message
   exception_stacktrace - Full stack trace

🏷️  METADATA
   service_name      - Application/service name
   service_version   - Version string
   otel_scope_name   - OpenTelemetry scope

📦 ATTRIBUTES
   attributes        - JSON object with custom data
                      Access with: attributes->>'key'

🔖 TAGS
   tags              - Array of string tags
                      Filter with: array_has(tags, 'tag')
    """
    click.echo(schema)

    info("\n📝 COMMON QUERIES:")
    click.echo("""
    -- Recent errors
    SELECT * FROM records
    WHERE is_exception = true
    ORDER BY start_timestamp DESC
    LIMIT 10

    -- Slow operations (> 1 second)
    SELECT span_name, duration, trace_id
    FROM records
    WHERE duration > 1
    ORDER BY duration DESC

    -- LLM calls
    SELECT * FROM records
    WHERE attributes->>'gen_ai.system' IS NOT NULL
    """)

    success("\n✓ Run 'logfire-query \"<SQL>\"' to execute queries")


@command("logfire-discover-scopes", help="Discover what scope types exist in your data")
@click.option("--hours", "-h", default=24, help="Look back N hours")
def logfire_discover_scopes(hours: int) -> None:
    """
    Show what otel_scope_name values exist in your data.

    This helps you understand what integrations are sending data.

    Example:
        project cmd logfire-discover-scopes --hours 6
    """
    info(f"Discovering scopes from the last {hours} hour(s)...\n")

    sql = f"""
    SELECT
        otel_scope_name,
        COUNT(*) as span_count,
        COUNT(DISTINCT trace_id) as trace_count
    FROM records
    WHERE start_timestamp >= now() - INTERVAL '{hours} hours'
    GROUP BY otel_scope_name
    ORDER BY span_count DESC
    LIMIT 50
    """

    try:
        data = run_query(sql)
        if not data:
            warning("No data found in the specified time range.")
            return

        info("SCOPE TYPES (otel_scope_name):\n")
        print_table(data, columns=["otel_scope_name", "span_count", "trace_count"])

        info(f"\n📊 Found {len(data)} different scope types")
        info("\nCommon scope patterns:")
        info("  • logfire.openai, logfire.anthropic → LLM calls")
        info("  • opentelemetry.instrumentation.fastapi → HTTP requests")
        info("  • opentelemetry.instrumentation.asyncpg → Database queries")

        success("\n✓ Use 'logfire-discover-sample --scope <name>' to see sample data")

    except Exception as e:
        error(f"Query failed: {e}")


@command("logfire-discover-sample", help="Sample data for a specific scope")
@click.option("--scope", "-s", required=True, help="otel_scope_name to sample")
@click.option("--limit", "-l", default=3, help="Number of samples")
@click.option("--json", "as_json", is_flag=True, help="Output as JSON")
def logfire_discover_sample(scope: str, limit: int, as_json: bool) -> None:
    """
    Show sample records for a specific scope to understand its structure.

    This is useful when you want to see what attributes a scope has.

    Example:
        project cmd logfire-discover-sample --scope logfire.openai
    """
    info(f"Sampling {limit} records from '{scope}'...\n")

    sql = f"""
    SELECT
        span_name,
        message,
        duration,
        attributes
    FROM records
    WHERE otel_scope_name = '{scope}'
    ORDER BY start_timestamp DESC
    LIMIT {limit}
    """

    try:
        data = run_query(sql)
        if not data:
            warning(f"No records found for scope: {scope}")
            return

        if as_json:
            print_json(data)
            return

        info(f"SAMPLE DATA for '{scope}':\n")

        for i, record in enumerate(data, 1):
            info(f"--- Record {i} ---")
            info(f"span_name: {record.get('span_name', 'N/A')}")
            info(f"message: {record.get('message', 'N/A')[:100]}...")
            info(f"duration: {record.get('duration', 'N/A')}s")

            attrs = record.get("attributes", {})
            if attrs:
                info("attributes:")
                if isinstance(attrs, dict):
                    # Show first 10 keys
                    keys = list(attrs.keys())[:10]
                    for key in keys:
                        val = attrs.get(key)
                        if isinstance(val, (dict, list)):
                            info(f"  • {key}: <{type(val).__name__}>")
                        else:
                            val_str = str(val)[:50]
                            info(f"  • {key}: {val_str}")
                    if len(attrs) > 10:
                        info(f"  ... and {len(attrs) - 10} more keys")
            info("")

        success("✓ Use these attribute names in your SQL queries")
        info("  Example: attributes->>'gen_ai.system'")

    except Exception as e:
        error(f"Query failed: {e}")


@command("logfire-discover-models", help="Discover what LLM models are in use")
@click.option("--hours", "-h", default=24, help="Look back N hours")
def logfire_discover_models(hours: int) -> None:
    """
    Show what LLM models are being used.

    Example:
        project cmd logfire-discover-models --hours 6
    """
    info(f"Discovering LLM models from the last {hours} hour(s)...\n")

    sql = f"""
    SELECT
        gen_ai_request_model as model,
        gen_ai_system as provider,
        COUNT(*) as calls,
        SUM(gen_ai_usage_input_tokens) as input_tokens,
        SUM(gen_ai_usage_output_tokens) as output_tokens,
        SUM(operation_cost) as total_cost
    FROM records
    WHERE gen_ai_system IS NOT NULL
      AND start_timestamp >= now() - INTERVAL '{hours} hours'
    GROUP BY gen_ai_request_model, gen_ai_system
    ORDER BY calls DESC
    """

    try:
        data = run_query(sql)
        if not data:
            warning("No LLM calls found in the specified time range.")
            return

        info("LLM MODELS IN USE:\n")
        print_table(
            data,
            columns=["model", "provider", "calls", "input_tokens", "output_tokens", "total_cost"],
        )

        total_cost = sum(float(r.get("total_cost", 0) or 0) for r in data)
        total_calls = sum(int(r.get("calls", 0) or 0) for r in data)

        info(f"\n📊 Total: {total_calls} calls, ${total_cost:.4f} cost")

    except Exception as e:
        error(f"Query failed: {e}")
