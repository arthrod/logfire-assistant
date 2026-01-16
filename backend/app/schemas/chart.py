from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.base import BaseSchema, TimestampSchema

# Basic chart types (use simple label/value data)
BasicChartType = Literal["bar", "line", "pie", "scatter", "area"]

# All supported chart types
ChartType = Literal["bar", "line", "pie", "scatter", "area", "heatmap", "sankey"]


class ChartDataPoint(BaseSchema):
    """Single data point for basic charts (bar, line, pie, scatter, area)."""

    label: str = Field(..., description="Label for this data point (e.g., date, category name)")
    value: float = Field(..., description="Numeric value to plot")


class HeatmapData(BaseSchema):
    """Data structure for heatmap charts."""

    x_categories: list[str] = Field(..., description="Categories for X axis (e.g., hours)")
    y_categories: list[str] = Field(..., description="Categories for Y axis (e.g., days)")
    values: list[list[float]] = Field(
        ..., description="2D array of values [y][x] - each row is a y category"
    )


class SankeyNode(BaseSchema):
    """Node in a Sankey diagram."""

    id: str = Field(..., description="Unique identifier for the node")
    label: str = Field(..., description="Display label for the node")


class SankeyLink(BaseSchema):
    """Link between nodes in a Sankey diagram."""

    source: str = Field(..., description="ID of the source node")
    target: str = Field(..., description="ID of the target node")
    value: float = Field(..., ge=0, description="Flow value (must be positive)")


class SankeyData(BaseSchema):
    """Data structure for Sankey diagrams."""

    nodes: list[SankeyNode] = Field(..., min_length=2, description="List of nodes")
    links: list[SankeyLink] = Field(..., min_length=1, description="List of links between nodes")


class ChartConfig(BaseSchema):
    """Configuration options for chart rendering."""

    x_label: str | None = Field(default=None, max_length=100, description="X-axis label")
    y_label: str | None = Field(default=None, max_length=100, description="Y-axis label")
    description: str | None = Field(default=None, max_length=500, description="Chart description")
    show_legend: bool = Field(default=True, description="Whether to show legend")
    show_grid: bool = Field(default=True, description="Whether to show grid lines")
    stacked: bool = Field(default=False, description="For bar/area charts - stack values")


class ChartSpec(BaseSchema):
    """Complete chart specification for frontend rendering.

    This is the main data structure returned by the chart tool.
    Frontend uses this to render interactive charts with Nivo.
    """

    chart_type: ChartType = Field(..., description="Type of chart to render")
    title: str = Field(..., max_length=255, description="Chart title")

    # Data - one of these will be populated based on chart_type
    data: list[ChartDataPoint] | None = Field(
        default=None, description="Data for basic charts (bar, line, pie, scatter, area)"
    )
    heatmap_data: HeatmapData | None = Field(default=None, description="Data for heatmap charts")
    sankey_data: SankeyData | None = Field(default=None, description="Data for sankey diagrams")

    config: ChartConfig = Field(default_factory=ChartConfig, description="Chart configuration")


# Legacy schemas for backwards compatibility


class ChartGenerateRequest(BaseSchema):
    """Request schema for generating a chart (legacy - used internally)."""

    chart_type: ChartType = Field(..., description="Type of chart to generate")
    title: str = Field(..., max_length=255, description="Chart title")
    data: list[ChartDataPoint] = Field(
        ..., min_length=1, max_length=100, description="Data points to visualize"
    )
    x_label: str | None = Field(default=None, max_length=100, description="X-axis label")
    y_label: str | None = Field(default=None, max_length=100, description="Y-axis label")
    description: str | None = Field(default=None, max_length=500, description="Chart description")
    width: int = Field(default=800, ge=200, le=2000, description="Chart width in pixels")
    height: int = Field(default=600, ge=200, le=1500, description="Chart height in pixels")


class ChartArtifactRead(BaseSchema, TimestampSchema):
    """Schema for reading a chart artifact (API response)."""

    id: UUID
    tool_call_id: UUID | None
    conversation_id: UUID
    chart_type: ChartType
    title: str
    description: str | None = None
    width: int
    height: int
    file_size_bytes: int | None = None
    url: str = Field(..., description="URL to access the chart image")


class ChartArtifactList(BaseSchema):
    """Schema for listing chart artifacts."""

    items: list[ChartArtifactRead]
    total: int


class ChartGenerateResult(BaseSchema):
    """Result returned by the generate_chart tool."""

    success: bool
    chart_id: UUID | None = None
    chart_url: str | None = None
    chart_type: ChartType | None = None
    title: str | None = None
    error: str | None = None
    hint: str | None = None
