import json
import logging
from enum import Enum

from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)


class ChartType(str, Enum):
    BAR = "bar"
    LINE = "line"
    PIE = "pie"
    SCATTER = "scatter"
    AREA = "area"
    HEATMAP = "heatmap"
    SANKEY = "sankey"


class ChartDataPoint(BaseModel):
    """Data point for basic charts (bar, pie, single-line charts)."""

    label: str = Field(..., description="Label for this data point (e.g., category name, date)")
    value: float = Field(..., description="Numeric value to plot")


class SeriesDataPoint(BaseModel):
    """Data point for multi-series charts (x, y coordinates)."""

    x: str = Field(..., description="X-axis value (e.g., date, timestamp, category)")
    y: float = Field(..., description="Y-axis numeric value")


class ChartSeries(BaseModel):
    """A single series/line in a multi-series chart."""

    id: str = Field(
        ..., description="Unique identifier for the series (e.g., 'errors', 'success', 'gpt-4o')"
    )
    data: list[SeriesDataPoint] = Field(..., description="List of data points for this series")


class HeatmapCell(BaseModel):
    """Single cell in a heatmap."""

    x: str = Field(..., description="X category (column)")
    y: str = Field(..., description="Y category (row)")
    value: float = Field(..., description="Cell value")


class SankeyNode(BaseModel):
    """Node in a Sankey diagram."""

    id: str = Field(..., description="Unique identifier for the node")
    label: str = Field(..., description="Display label for the node")


class SankeyLink(BaseModel):
    """Link between nodes in a Sankey diagram."""

    source: str = Field(..., description="ID of the source node")
    target: str = Field(..., description="ID of the target node")
    value: float = Field(..., ge=0, description="Flow value (must be positive)")


def _error_response(error: str, hint: str) -> str:
    """Standardized error response."""
    return json.dumps({"error": error, "hint": hint})


def _success_response(chart_spec: dict, title: str) -> str:
    """Standardized success response."""
    return json.dumps(
        {
            "success": True,
            "chart": chart_spec,
            "message": f"Chart '{title}' ready for display.",
        }
    )


def _build_config(
    x_label: str | None,
    y_label: str | None,
    description: str | None,
    show_legend: bool = True,
    show_grid: bool = True,
    multi_series: bool = False,
) -> dict:
    """Build chart config dict."""
    config = {
        "x_label": x_label,
        "y_label": y_label,
        "description": description,
        "show_legend": show_legend,
        "show_grid": show_grid,
    }
    if multi_series:
        config["multi_series"] = True
    return config


def _validate_sankey(
    nodes: list[SankeyNode] | None,
    links: list[SankeyLink] | None,
) -> str | None:
    """Validate sankey data. Returns error message or None if valid."""
    if not nodes or not links:
        return "sankey chart requires 'sankey_nodes' and 'sankey_links' parameters"

    node_ids = {n.id for n in nodes}
    for link in links:
        if link.source not in node_ids:
            return f"Link source '{link.source}' not found in nodes"
        if link.target not in node_ids:
            return f"Link target '{link.target}' not found in nodes"
        if link.source == link.target:
            return f"Link cannot connect node '{link.source}' to itself"
    return None


def _build_single_series_chart(
    chart_type: str,
    title: str,
    data: list[ChartDataPoint],
    x_label: str | None,
    y_label: str | None,
    description: str | None,
) -> dict:
    """Build chart spec for single-series charts (bar, pie, single line)."""
    return {
        "chart_type": chart_type,
        "title": title,
        "data": [{"label": d.label, "value": d.value} for d in data],
        "config": _build_config(
            x_label,
            y_label,
            description,
            show_grid=(chart_type != ChartType.PIE),
        ),
    }


def _build_multi_series_chart(
    chart_type: str,
    title: str,
    series_data: list[ChartSeries],
    x_label: str | None,
    y_label: str | None,
    description: str | None,
) -> dict:
    """Build chart spec for multi-series charts (multiple lines/areas)."""
    return {
        "chart_type": chart_type,
        "title": title,
        "series_data": [
            {"id": s.id, "data": [{"x": p.x, "y": p.y} for p in s.data]} for s in series_data
        ],
        "config": _build_config(x_label, y_label, description, multi_series=True),
    }


def _build_heatmap_chart(
    title: str,
    heatmap_data: list[HeatmapCell],
    x_label: str | None,
    y_label: str | None,
    description: str | None,
) -> dict:
    """Build chart spec for heatmap."""
    return {
        "chart_type": ChartType.HEATMAP.value,
        "title": title,
        "heatmap_data": [{"x": d.x, "y": d.y, "value": d.value} for d in heatmap_data],
        "config": _build_config(x_label, y_label, description),
    }


def _build_sankey_chart(
    title: str,
    nodes: list[SankeyNode],
    links: list[SankeyLink],
    description: str | None,
) -> dict:
    """Build chart spec for sankey diagram."""
    return {
        "chart_type": ChartType.SANKEY.value,
        "title": title,
        "sankey_data": {
            "nodes": [{"id": n.id, "label": n.label} for n in nodes],
            "links": [
                {"source": lnk.source, "target": lnk.target, "value": lnk.value} for lnk in links
            ],
        },
        "config": {"description": description, "show_legend": False},
    }


async def generate_chart(
    chart_type: ChartType = Field(
        ...,
        description="Type of chart to generate",
    ),
    title: str = Field(..., description="Chart title"),
    data: list[ChartDataPoint] | None = Field(
        default=None,
        description="Data points for single-series charts. Each point has a label and value. Use for bar, pie charts or single-line charts.",
    ),
    series_data: list[ChartSeries] | None = Field(
        default=None,
        description="Data for multi-series charts (multiple lines/areas). Each series has an id and list of {x, y} points. Use for comparing trends (e.g., errors vs success over time, latency by model).",
    ),
    heatmap_data: list[HeatmapCell] | None = Field(
        default=None,
        description="Data for heatmap. List of cells with x (column), y (row), and value. Required for heatmap charts.",
    ),
    sankey_nodes: list[SankeyNode] | None = Field(
        default=None,
        description="Nodes for sankey diagram. Each node has id and label. Required for sankey charts.",
    ),
    sankey_links: list[SankeyLink] | None = Field(
        default=None,
        description="Links for sankey diagram. Each link has source (node id), target (node id), and value. Required for sankey charts.",
    ),
    x_label: str | None = Field(default=None, description="Label for x-axis"),
    y_label: str | None = Field(default=None, description="Label for y-axis"),
    description: str | None = Field(default=None, description="Chart description"),
) -> str:
    """Generate a visualization chart from data.

    Returns chart data as JSON that will be rendered interactively in the UI.
    Use this when you have numerical data that would benefit from visualization.

    **Chart Types and Required Data:**

    | Chart Type | Required Parameter | Description |
    |------------|-------------------|-------------|
    | bar | data | Compare values across categories |
    | line | data OR series_data | Show trends over time (use series_data for multiple lines) |
    | pie | data | Show proportions (requires positive values) |
    | scatter | data OR series_data | Show correlations (use series_data for multiple series) |
    | area | data OR series_data | Show cumulative values (use series_data for stacked areas) |
    | heatmap | heatmap_data | Show patterns across two dimensions |
    | sankey | sankey_nodes + sankey_links | Show flow between nodes |

    **Example - Bar Chart (single series):**
    ```
    generate_chart(
        chart_type="bar",
        title="Token Usage by Model",
        data=[
            {"label": "gpt-4o", "value": 1245000},
            {"label": "gpt-4o-mini", "value": 890000}
        ],
        y_label="Tokens"
    )
    ```

    **Example - Multi-Line Chart (comparing trends):**
    ```
    generate_chart(
        chart_type="line",
        title="Errors vs Success Over Time",
        series_data=[
            {
                "id": "errors",
                "data": [
                    {"x": "2024-01-01", "y": 10},
                    {"x": "2024-01-02", "y": 15},
                    {"x": "2024-01-03", "y": 8}
                ]
            },
            {
                "id": "success",
                "data": [
                    {"x": "2024-01-01", "y": 90},
                    {"x": "2024-01-02", "y": 85},
                    {"x": "2024-01-03", "y": 92}
                ]
            }
        ],
        x_label="Date",
        y_label="Count"
    )
    ```

    **Example - Latency Percentiles Over Time:**
    ```
    generate_chart(
        chart_type="line",
        title="Latency Percentiles",
        series_data=[
            {"id": "p50", "data": [{"x": "10:00", "y": 120}, {"x": "11:00", "y": 115}]},
            {"id": "p95", "data": [{"x": "10:00", "y": 450}, {"x": "11:00", "y": 480}]},
            {"id": "p99", "data": [{"x": "10:00", "y": 890}, {"x": "11:00", "y": 920}]}
        ],
        x_label="Time",
        y_label="Latency (ms)"
    )
    ```

    **Example - Requests by Model Over Time:**
    ```
    generate_chart(
        chart_type="line",
        title="Requests by Model",
        series_data=[
            {"id": "gpt-4o", "data": [{"x": "Mon", "y": 234}, {"x": "Tue", "y": 289}]},
            {"id": "gpt-4o-mini", "data": [{"x": "Mon", "y": 1456}, {"x": "Tue", "y": 1523}]},
            {"id": "claude-3", "data": [{"x": "Mon", "y": 89}, {"x": "Tue", "y": 102}]}
        ],
        x_label="Day",
        y_label="Requests"
    )
    ```

    **Example - Heatmap:**
    ```
    generate_chart(
        chart_type="heatmap",
        title="Requests by Hour and Day",
        heatmap_data=[
            {"x": "00:00", "y": "Mon", "value": 10},
            {"x": "06:00", "y": "Mon", "value": 50}
        ],
        x_label="Hour",
        y_label="Day"
    )
    ```

    **Example - Sankey:**
    ```
    generate_chart(
        chart_type="sankey",
        title="Request Flow",
        sankey_nodes=[
            {"id": "gateway", "label": "API Gateway"},
            {"id": "auth", "label": "Auth Service"},
            {"id": "db", "label": "Database"}
        ],
        sankey_links=[
            {"source": "gateway", "target": "auth", "value": 1000},
            {"source": "auth", "target": "db", "value": 800}
        ]
    )
    ```

    Args:
        chart_type: Type of chart to generate.
        title: Chart title.
        data: Data points for single-series charts (bar, pie, single line).
        series_data: Data for multi-series charts (multiple lines/areas/scatter).
        heatmap_data: Data for heatmap charts.
        sankey_nodes: Nodes for sankey diagrams.
        sankey_links: Links for sankey diagrams.
        x_label: Optional x-axis label.
        y_label: Optional y-axis label.
        description: Optional description.

    Returns:
        JSON string with chart specification for frontend rendering.
    """
    try:
        # Bar / Pie charts
        if chart_type in (ChartType.BAR, ChartType.PIE):
            if not data:
                return _error_response(
                    f"{chart_type} chart requires 'data' parameter",
                    "Provide data as list of {label, value} objects",
                )
            if chart_type == ChartType.PIE and any(d.value <= 0 for d in data):
                return _error_response(
                    "Pie chart requires all positive values",
                    "Filter out zero or negative values",
                )
            chart_spec = _build_single_series_chart(
                chart_type, title, data, x_label, y_label, description
            )

        # Line / Scatter / Area charts
        elif chart_type in (ChartType.LINE, ChartType.SCATTER, ChartType.AREA):
            if series_data:
                if not all(s.data for s in series_data):
                    return _error_response(
                        "Series has no data points",
                        "Each series must have at least one data point",
                    )
                chart_spec = _build_multi_series_chart(
                    chart_type, title, series_data, x_label, y_label, description
                )
            elif data:
                chart_spec = _build_single_series_chart(
                    chart_type, title, data, x_label, y_label, description
                )
            else:
                return _error_response(
                    f"{chart_type} chart requires 'data' or 'series_data'",
                    "Use 'data' for single series or 'series_data' for multiple",
                )

        # Heatmap
        elif chart_type == ChartType.HEATMAP:
            if not heatmap_data:
                return _error_response(
                    "heatmap requires 'heatmap_data' parameter",
                    "Provide heatmap_data as list of {x, y, value} objects",
                )
            chart_spec = _build_heatmap_chart(title, heatmap_data, x_label, y_label, description)

        # Sankey
        elif chart_type == ChartType.SANKEY:
            if error := _validate_sankey(sankey_nodes, sankey_links):
                return _error_response(error, "Check node ids and link references")
            # sankey_nodes and sankey_links are guaranteed non-None after validation
            chart_spec = _build_sankey_chart(title, sankey_nodes, sankey_links, description)  # type: ignore[arg-type]

        else:
            return _error_response(
                f"Unknown chart type: {chart_type}",
                "Use: bar, line, pie, scatter, area, heatmap, sankey",
            )

        return _success_response(chart_spec, title)

    except Exception as e:
        logger.exception(f"Error generating chart: {e}")
        return json.dumps(
            {
                "error": str(e),
                "error_type": type(e).__name__,
                "hint": "Failed to generate chart. Check data validity.",
            }
        )
