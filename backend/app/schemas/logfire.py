from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field

from app.schemas.base import BaseSchema


class EnvironmentListResponse(BaseModel):
    """Response containing list of deployment environments."""

    environments: list[str] = Field(
        default_factory=list,
        description="List of distinct deployment environment names",
    )
    cached: bool = Field(
        default=False,
        description="Whether the data was retrieved from cache",
    )
    selected: list[str] = Field(
        default_factory=list,
        description="Currently selected environments",
    )


class TimeRange(str, Enum):
    """Supported time ranges for Logfire queries."""

    ONE_HOUR = "1h"
    SIX_HOURS = "6h"
    TWENTY_FOUR_HOURS = "24h"
    SEVEN_DAYS = "7d"


class ResponseFormat(str, Enum):
    """Response format for token efficiency control."""

    CONCISE = "concise"
    DETAILED = "detailed"


class ComparisonFocus(str, Enum):
    """Focus area for trace comparison."""

    TIMING = "timing"
    STRUCTURE = "structure"
    ERRORS = "errors"
    ALL = "all"


class GroupBy(str, Enum):
    """Grouping options for aggregated queries."""

    EXCEPTION_TYPE = "exception_type"
    SPAN_NAME = "span_name"
    SERVICE = "service"
    MODEL = "model"
    AGENT = "agent"
    HOUR = "hour"


class ServiceStatus(str, Enum):
    """Health status indicators."""

    HEALTHY = "healthy"
    DEGRADED = "degraded"
    CRITICAL = "critical"


class LogLevel(str, Enum):
    """Log level filter options."""

    DEBUG = "debug"
    INFO = "info"
    WARN = "warn"
    ERROR = "error"


class GetTraceAnalysisParams(BaseSchema):
    """Parameters for get_trace_analysis tool."""

    trace_id: str = Field(..., description="32-character hex trace ID")
    response_format: ResponseFormat = Field(
        default=ResponseFormat.CONCISE,
        description="Level of detail in response",
    )
    include_llm_details: bool = Field(
        default=True,
        description="Include LLM-specific details (prompts, token usage)",
    )


class SearchExceptionsParams(BaseSchema):
    """Parameters for search_exceptions tool."""

    time_range: TimeRange = Field(
        default=TimeRange.TWENTY_FOUR_HOURS,
        description="How far back to search",
    )
    exception_type: str | None = Field(
        default=None,
        description="Filter by exception type (e.g., 'ValueError')",
    )
    service_name: str | None = Field(
        default=None,
        description="Filter by service name",
    )
    span_name_pattern: str | None = Field(
        default=None,
        description="Filter by span name pattern (SQL LIKE syntax)",
    )
    group_by: GroupBy = Field(
        default=GroupBy.EXCEPTION_TYPE,
        description="How to group results",
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.CONCISE,
        description="Level of detail in response",
    )
    limit: int = Field(
        default=20,
        ge=1,
        le=100,
        description="Maximum number of results",
    )


class AnalyzeToolPerformanceParams(BaseSchema):
    """Parameters for analyze_agent_tool_performance tool."""

    time_range: TimeRange = Field(
        default=TimeRange.TWENTY_FOUR_HOURS,
        description="How far back to analyze",
    )
    agent_name: str | None = Field(
        default=None,
        description="Filter by specific agent name",
    )
    tool_name: str | None = Field(
        default=None,
        description="Filter by specific tool name",
    )
    include_improvement_suggestions: bool = Field(
        default=True,
        description="Include AI-generated improvement suggestions",
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.CONCISE,
        description="Level of detail in response",
    )


class CompareTracesParams(BaseSchema):
    """Parameters for compare_traces tool."""

    trace_ids: list[str] = Field(
        ...,
        min_length=2,
        max_length=5,
        description="List of 2-5 trace IDs to compare",
    )
    comparison_focus: ComparisonFocus = Field(
        default=ComparisonFocus.ALL,
        description="Focus area for comparison",
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.CONCISE,
        description="Level of detail in response",
    )


class GetLLMUsageSummaryParams(BaseSchema):
    """Parameters for get_llm_usage_summary tool."""

    time_range: TimeRange = Field(
        default=TimeRange.TWENTY_FOUR_HOURS,
        description="How far back to analyze",
    )
    group_by: GroupBy = Field(
        default=GroupBy.MODEL,
        description="How to aggregate data",
    )
    service_name: str | None = Field(
        default=None,
        description="Filter by service name",
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.CONCISE,
        description="Level of detail in response",
    )


class SearchSpansParams(BaseSchema):
    """Parameters for search_spans_by_criteria tool."""

    time_range: TimeRange = Field(
        default=TimeRange.TWENTY_FOUR_HOURS,
        description="How far back to search",
    )
    span_name_pattern: str | None = Field(
        default=None,
        description="SQL LIKE pattern for span_name",
    )
    message_contains: str | None = Field(
        default=None,
        description="Text to search in message field",
    )
    min_duration_ms: int | None = Field(
        default=None,
        ge=0,
        description="Minimum span duration in milliseconds",
    )
    level: LogLevel | None = Field(
        default=None,
        description="Minimum log level",
    )
    has_exception: bool | None = Field(
        default=None,
        description="Filter for spans with/without exceptions",
    )
    service_name: str | None = Field(
        default=None,
        description="Filter by service name",
    )
    attribute_filter: dict[str, str] | None = Field(
        default=None,
        description="Filter by attributes, e.g., {'user_id': '123'}",
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.CONCISE,
        description="Level of detail in response",
    )
    limit: int = Field(
        default=50,
        ge=1,
        le=500,
        description="Maximum results to return",
    )


class GetServiceHealthParams(BaseSchema):
    """Parameters for get_service_health_overview tool."""

    time_range: TimeRange = Field(
        default=TimeRange.ONE_HOUR,
        description="How far back to analyze",
    )
    service_name: str | None = Field(
        default=None,
        description="Filter to specific service",
    )
    include_comparison: bool = Field(
        default=True,
        description="Compare current period to previous period",
    )


class SpanSummary(BaseModel):
    """Summary of a span."""

    span_id: str
    span_name: str
    message: str | None = None
    duration_ms: float | None = None
    status: str = "success"
    is_error: bool = False


class ErrorPattern(BaseModel):
    """Error pattern in search results."""

    pattern_id: str
    exception_type: str
    message_preview: str
    occurrence_count: int
    first_seen: datetime
    last_seen: datetime
    affected_spans: list[str]
    sample_trace_id: str
    severity_indicator: str = "medium"


class ToolPerformance(BaseModel):
    """Performance metrics for a tool."""

    name: str
    calls: int
    success_rate: float
    avg_latency_ms: float
    p95_latency_ms: float | None = None
    failure_modes: list[dict[str, Any]] = Field(default_factory=list)


class ImprovementSuggestion(BaseModel):
    """Suggestion for tool improvement."""

    tool: str
    issue: str
    suggestion: str
    impact: str | None = None


class TraceSummary(BaseModel):
    """Summary of a trace for comparison."""

    trace_id: str
    label: str
    total_duration_ms: float
    span_count: int
    status: str
    critical_path: list[str]
    error_point: dict[str, str] | None = None


class ServiceHealth(BaseModel):
    """Health metrics for a service."""

    name: str
    status: ServiceStatus
    requests: int
    error_rate: float
    avg_latency_ms: float
    p95_latency_ms: float | None = None
    trend: dict[str, str] | None = None
    alert: str | None = None


class ModelUsage(BaseModel):
    """LLM model usage statistics."""

    model: str
    requests: int
    tokens: dict[str, int]
    cost_usd: float | None = None
    avg_latency_ms: float


class TraceAnalysisResponse(BaseSchema):
    """Response from get_trace_analysis tool."""

    trace_id: str
    summary: dict[str, Any]
    critical_path: list[dict[str, Any]]
    errors: list[dict[str, Any]]
    tool_calls: list[dict[str, Any]]
    llm_details: dict[str, Any] | None = None


class SearchExceptionsResponse(BaseSchema):
    """Response from search_exceptions tool."""

    time_range: str
    total_errors: int
    unique_patterns: int
    errors: list[ErrorPattern]
    trend: str


class ToolPerformanceResponse(BaseSchema):
    """Response from analyze_agent_tool_performance tool."""

    time_range: str
    summary: dict[str, Any]
    tools: list[ToolPerformance]
    common_patterns: list[dict[str, Any]] = Field(default_factory=list)
    improvement_suggestions: list[ImprovementSuggestion] = Field(default_factory=list)


class CompareTracesResponse(BaseSchema):
    """Response from compare_traces tool."""

    traces_compared: int
    comparison_summary: dict[str, Any]
    traces: list[TraceSummary]
    divergence_point: dict[str, Any] | None = None
    likely_cause: str | None = None


class LLMUsageSummaryResponse(BaseSchema):
    """Response from get_llm_usage_summary tool."""

    time_range: str
    total_summary: dict[str, Any]
    by_model: list[ModelUsage]
    cost_trend: str | None = None
    optimization_opportunities: list[str] = Field(default_factory=list)


class SearchSpansResponse(BaseSchema):
    """Response from search_spans_by_criteria tool."""

    query_summary: str
    total_matches: int
    returned: int
    spans: list[SpanSummary]
    aggregations: dict[str, Any] | None = None


class ServiceHealthResponse(BaseSchema):
    """Response from get_service_health_overview tool."""

    timestamp: datetime
    time_range: str
    overall_status: ServiceStatus
    services: list[ServiceHealth]
    recommendations: list[str] = Field(default_factory=list)
