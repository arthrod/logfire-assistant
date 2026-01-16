import { ResponsiveBar } from '@nivo/bar';
import { ResponsiveHeatMap } from '@nivo/heatmap';
import { ResponsiveLine, type SliceTooltipProps } from '@nivo/line';
import { ResponsivePie } from '@nivo/pie';
import { ResponsiveSankey } from '@nivo/sankey';
import { ResponsiveScatterPlot } from '@nivo/scatterplot';
import { Download } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '@/stores/settings-store';

// Custom line chart tooltip that renders via portal
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SliceData = SliceTooltipProps<any>['slice'];

interface LineTooltipProps {
  slice: SliceData;
  isDark: boolean;
}

function LineChartTooltip({ slice, isDark }: LineTooltipProps) {
  const [position, setPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setPosition({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const tooltipContent = (
    <div
      style={{
        position: 'fixed',
        left: position.x + 12,
        top: position.y - 12,
        background: isDark ? '#1a1a1a' : '#ffffff',
        color: isDark ? '#e5e5e5' : '#1a1a2e',
        fontSize: 11,
        borderRadius: 6,
        boxShadow: isDark ? '0 4px 12px rgba(0,0,0,0.4)' : '0 4px 12px rgba(0,0,0,0.1)',
        border: `1px solid ${isDark ? '#333' : '#e5e7eb'}`,
        padding: '8px 12px',
        pointerEvents: 'none' as const,
        zIndex: 99999,
        maxWidth: 250,
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: 4 }}>
        {String(slice.points[0]?.data.x ?? '')}
      </div>
      {slice.points.map((point) => (
        <div
          key={point.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '2px 0',
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: point.seriesColor ?? point.color,
            }}
          />
          <span style={{ color: isDark ? '#a0a0a0' : '#6b7280' }}>{String(point.seriesId)}:</span>
          <span style={{ fontWeight: 500 }}>{point.data.yFormatted}</span>
        </div>
      ))}
    </div>
  );

  return createPortal(tooltipContent, document.body);
}

// Chart data types
interface ChartDataPoint {
  label: string;
  value: number;
}

// Multi-series data types
interface SeriesDataPoint {
  x: string;
  y: number;
}

interface ChartSeries {
  id: string;
  data: SeriesDataPoint[];
}

interface HeatmapCell {
  x: string;
  y: string;
  value: number;
}

interface SankeyNode {
  id: string;
  label: string;
}

interface SankeyLink {
  source: string;
  target: string;
  value: number;
}

interface ChartConfig {
  x_label?: string;
  y_label?: string;
  description?: string;
  show_legend?: boolean;
  show_grid?: boolean;
  multi_series?: boolean;
}

interface ChartSpec {
  chart_type: 'bar' | 'line' | 'pie' | 'scatter' | 'area' | 'heatmap' | 'sankey';
  title: string;
  data?: ChartDataPoint[];
  series_data?: ChartSeries[];
  heatmap_data?: HeatmapCell[];
  sankey_data?: {
    nodes: SankeyNode[];
    links: SankeyLink[];
  };
  config?: ChartConfig;
}

interface ChartRendererProps {
  spec: ChartSpec;
  height?: number;
}

// Theme colors for charts
const getChartTheme = (isDark: boolean) => ({
  background: 'transparent',
  textColor: isDark ? '#e5e5e5' : '#1a1a2e',
  fontSize: 11,
  axis: {
    domain: {
      line: {
        stroke: isDark ? '#3a3a3a' : '#e5e7eb',
        strokeWidth: 1,
      },
    },
    legend: {
      text: {
        fontSize: 11,
        fill: isDark ? '#a0a0a0' : '#6b7280',
      },
    },
    ticks: {
      line: {
        stroke: isDark ? '#3a3a3a' : '#e5e7eb',
        strokeWidth: 1,
      },
      text: {
        fontSize: 10,
        fill: isDark ? '#a0a0a0' : '#6b7280',
      },
    },
  },
  grid: {
    line: {
      stroke: isDark ? '#2a2a2a' : '#f1f3f4',
      strokeWidth: 1,
    },
  },
  legends: {
    text: {
      fontSize: 10,
      fill: isDark ? '#a0a0a0' : '#6b7280',
    },
  },
  tooltip: {
    container: {
      background: isDark ? '#1a1a1a' : '#ffffff',
      color: isDark ? '#e5e5e5' : '#1a1a2e',
      fontSize: 11,
      borderRadius: '6px',
      boxShadow: isDark ? '0 4px 12px rgba(0,0,0,0.4)' : '0 4px 12px rgba(0,0,0,0.1)',
      border: `1px solid ${isDark ? '#333' : '#e5e7eb'}`,
    },
  },
});

// Chart color palette
const getChartColors = (isDark: boolean) => [
  isDark ? '#f97316' : '#ea580c', // orange
  isDark ? '#3b82f6' : '#2563eb', // blue
  isDark ? '#22c55e' : '#16a34a', // green
  isDark ? '#a855f7' : '#9333ea', // purple
  isDark ? '#ec4899' : '#db2777', // pink
  isDark ? '#14b8a6' : '#0d9488', // teal
  isDark ? '#f59e0b' : '#d97706', // amber
  isDark ? '#6366f1' : '#4f46e5', // indigo
];

export function ChartRenderer({ spec, height = 300 }: ChartRendererProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useSettingsStore();
  const isDark = resolvedTheme === 'dark';

  const theme = getChartTheme(isDark);
  const colors = getChartColors(isDark);

  // Download chart as PNG
  const handleDownload = useCallback(async () => {
    if (!chartRef.current) return;

    try {
      // Use html2canvas-like approach with SVG
      const svgElement = chartRef.current.querySelector('svg');
      if (!svgElement) return;

      const svgData = new XMLSerializer().serializeToString(svgElement);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const img = new Image();
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      img.onload = () => {
        canvas.width = img.width * 2; // 2x for better quality
        canvas.height = img.height * 2;
        ctx.scale(2, 2);
        ctx.fillStyle = isDark ? '#1a1a1a' : '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);

        const link = document.createElement('a');
        link.download = `${spec.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();

        URL.revokeObjectURL(url);
      };

      img.src = url;
    } catch (error) {
      console.error('Failed to download chart:', error);
    }
  }, [spec.title, isDark]);

  const renderChart = () => {
    const { chart_type, data, series_data, heatmap_data, sankey_data, config } = spec;

    switch (chart_type) {
      case 'bar':
        if (!data) return null;
        return (
          <ResponsiveBar
            data={data.map((d) => ({ id: d.label, value: d.value }))}
            keys={['value']}
            indexBy="id"
            margin={{ top: 20, right: 20, bottom: 50, left: 60 }}
            padding={0.3}
            colors={colors}
            theme={theme}
            axisBottom={{
              tickSize: 5,
              tickPadding: 5,
              tickRotation: data.length > 5 ? -45 : 0,
              legend: config?.x_label,
              legendPosition: 'middle',
              legendOffset: 40,
            }}
            axisLeft={{
              tickSize: 5,
              tickPadding: 5,
              tickRotation: 0,
              legend: config?.y_label,
              legendPosition: 'middle',
              legendOffset: -50,
            }}
            enableLabel={false}
            enableGridY={config?.show_grid !== false}
            animate={false}
          />
        );

      case 'line':
      case 'area': {
        // Support both single-series (data) and multi-series (series_data)
        let lineData: { id: string; data: { x: string; y: number }[] }[];
        let tickCount = 0;
        let seriesCount = 1;

        if (series_data && series_data.length > 0) {
          // Multi-series format
          lineData = series_data.map((series) => ({
            id: series.id,
            data: series.data.map((d) => ({ x: d.x, y: d.y })),
          }));
          tickCount = series_data[0]?.data.length ?? 0;
          seriesCount = series_data.length;
        } else if (data) {
          // Single-series format (backward compatible)
          lineData = [
            {
              id: spec.title,
              data: data.map((d) => ({ x: d.label, y: d.value })),
            },
          ];
          tickCount = data.length;
        } else {
          return null;
        }

        const showLegend = config?.show_legend !== false && seriesCount > 1;
        const hasRotatedLabels = tickCount > 5;

        return (
          <ResponsiveLine
            data={lineData}
            margin={{
              top: 20,
              right: 20,
              bottom: showLegend ? (hasRotatedLabels ? 100 : 75) : hasRotatedLabels ? 70 : 50,
              left: 60,
            }}
            xScale={{ type: 'point' }}
            yScale={{ type: 'linear', min: 'auto', max: 'auto' }}
            colors={seriesCount > 1 ? colors : [colors[0]]}
            theme={theme}
            axisBottom={{
              tickSize: 5,
              tickPadding: 5,
              tickRotation: hasRotatedLabels ? -45 : 0,
              legend: config?.x_label,
              legendPosition: 'middle',
              legendOffset: hasRotatedLabels ? 60 : 40,
            }}
            axisLeft={{
              tickSize: 5,
              tickPadding: 5,
              tickRotation: 0,
              legend: config?.y_label,
              legendPosition: 'middle',
              legendOffset: -50,
            }}
            pointSize={8}
            pointColor={{ theme: 'background' }}
            pointBorderWidth={2}
            pointBorderColor={{ from: 'serieColor' }}
            enableArea={chart_type === 'area'}
            areaOpacity={0.3}
            enableGridX={false}
            enableGridY={config?.show_grid !== false}
            useMesh={true}
            animate={false}
            enableSlices="x"
            sliceTooltip={({ slice }) => <LineChartTooltip slice={slice} isDark={isDark} />}
            legends={
              showLegend
                ? [
                    {
                      anchor: 'bottom',
                      direction: 'row',
                      justify: false,
                      translateX: 0,
                      translateY: hasRotatedLabels ? 95 : 70,
                      itemsSpacing: 16,
                      itemDirection: 'left-to-right',
                      itemWidth: 100,
                      itemHeight: 16,
                      itemOpacity: 0.85,
                      symbolSize: 10,
                      symbolShape: 'circle',
                    },
                  ]
                : []
            }
          />
        );
      }

      case 'pie':
        if (!data) return null;
        return (
          <ResponsivePie
            data={data.map((d) => ({ id: d.label, label: d.label, value: d.value }))}
            margin={{ top: 20, right: 80, bottom: 20, left: 80 }}
            innerRadius={0.4}
            padAngle={0.7}
            cornerRadius={3}
            colors={colors}
            theme={theme}
            borderWidth={1}
            borderColor={{ from: 'color', modifiers: [['darker', 0.2]] }}
            arcLinkLabelsSkipAngle={10}
            arcLinkLabelsTextColor={isDark ? '#a0a0a0' : '#6b7280'}
            arcLinkLabelsThickness={2}
            arcLinkLabelsColor={{ from: 'color' }}
            arcLabelsSkipAngle={10}
            arcLabelsTextColor={{ from: 'color', modifiers: [['darker', 2]] }}
            animate={false}
          />
        );

      case 'scatter': {
        // Support both single-series (data) and multi-series (series_data)
        let scatterData: { id: string; data: { x: number; y: number }[] }[];
        let seriesCount = 1;

        if (series_data && series_data.length > 0) {
          // Multi-series format - use index as x for scatter
          scatterData = series_data.map((series) => ({
            id: series.id,
            data: series.data.map((d, i) => ({ x: i, y: d.y })),
          }));
          seriesCount = series_data.length;
        } else if (data) {
          // Single-series format (backward compatible)
          scatterData = [
            {
              id: spec.title,
              data: data.map((d, i) => ({ x: i, y: d.value })),
            },
          ];
        } else {
          return null;
        }

        const showLegend = config?.show_legend !== false && seriesCount > 1;

        return (
          <ResponsiveScatterPlot
            data={scatterData}
            margin={{
              top: 20,
              right: 20,
              bottom: showLegend ? 70 : 50,
              left: 60,
            }}
            xScale={{ type: 'linear', min: 'auto', max: 'auto' }}
            yScale={{ type: 'linear', min: 'auto', max: 'auto' }}
            colors={seriesCount > 1 ? colors : [colors[0]]}
            theme={theme}
            axisBottom={{
              tickSize: 5,
              tickPadding: 5,
              legend: config?.x_label,
              legendPosition: 'middle',
              legendOffset: showLegend ? 55 : 40,
            }}
            axisLeft={{
              tickSize: 5,
              tickPadding: 5,
              legend: config?.y_label,
              legendPosition: 'middle',
              legendOffset: -50,
            }}
            nodeSize={10}
            useMesh={true}
            animate={false}
            legends={
              showLegend
                ? [
                    {
                      anchor: 'bottom',
                      direction: 'row',
                      justify: false,
                      translateX: 0,
                      translateY: 65,
                      itemsSpacing: 16,
                      itemDirection: 'left-to-right',
                      itemWidth: 100,
                      itemHeight: 16,
                      itemOpacity: 0.85,
                      symbolSize: 10,
                      symbolShape: 'circle',
                    },
                  ]
                : []
            }
          />
        );
      }

      case 'heatmap': {
        if (!heatmap_data) return null;
        // Transform heatmap data to Nivo format
        const yCategories = [...new Set(heatmap_data.map((d) => d.y))];
        const xCategories = [...new Set(heatmap_data.map((d) => d.x))];
        const heatmapNivoData = yCategories.map((y) => ({
          id: y,
          data: xCategories.map((x) => {
            const cell = heatmap_data.find((d) => d.x === x && d.y === y);
            return { x, y: cell?.value ?? 0 };
          }),
        }));

        return (
          <ResponsiveHeatMap
            data={heatmapNivoData}
            margin={{ top: 20, right: 60, bottom: 50, left: 60 }}
            valueFormat=">-.2s"
            axisTop={null}
            axisBottom={{
              tickSize: 5,
              tickPadding: 5,
              tickRotation: xCategories.length > 8 ? -45 : 0,
              legend: config?.x_label,
              legendPosition: 'middle',
              legendOffset: 40,
            }}
            axisLeft={{
              tickSize: 5,
              tickPadding: 5,
              legend: config?.y_label,
              legendPosition: 'middle',
              legendOffset: -50,
            }}
            colors={{
              type: 'sequential',
              scheme: isDark ? 'oranges' : 'blues',
            }}
            theme={theme}
            emptyColor={isDark ? '#2a2a2a' : '#f1f3f4'}
            animate={false}
          />
        );
      }

      case 'sankey':
        if (!sankey_data) return null;
        return (
          <ResponsiveSankey
            data={{
              nodes: sankey_data.nodes.map((n) => ({ id: n.id, label: n.label })),
              links: sankey_data.links.map((l) => ({
                source: l.source,
                target: l.target,
                value: l.value,
              })),
            }}
            margin={{ top: 20, right: 160, bottom: 20, left: 50 }}
            align="justify"
            colors={colors}
            theme={theme}
            nodeOpacity={1}
            nodeThickness={18}
            nodeInnerPadding={3}
            nodeSpacing={24}
            nodeBorderWidth={0}
            nodeBorderRadius={3}
            linkOpacity={0.5}
            linkHoverOpacity={0.8}
            linkContract={3}
            enableLinkGradient={true}
            labelPosition="outside"
            labelOrientation="horizontal"
            labelPadding={16}
            labelTextColor={isDark ? '#a0a0a0' : '#6b7280'}
            animate={false}
          />
        );

      default:
        return (
          <div className="flex items-center justify-center h-full text-[var(--text-muted)]">
            Unknown chart type: {chart_type}
          </div>
        );
    }
  };

  return (
    <div className="my-2">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-sm font-medium text-[var(--text-primary)]">{spec.title}</h4>
        <button
          onClick={handleDownload}
          className={cn(
            'p-1.5 rounded-md',
            'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            'hover:bg-[var(--bg-hover)]',
            'transition-colors'
          )}
          title="Download as PNG"
        >
          <Download className="h-4 w-4" />
        </button>
      </div>

      {/* Chart container */}
      <div
        ref={chartRef}
        className="relative rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
        style={{ height }}
      >
        {renderChart()}
      </div>

      {/* Description */}
      {spec.config?.description && (
        <p className="mt-1.5 text-xs text-[var(--text-muted)] italic">{spec.config.description}</p>
      )}
    </div>
  );
}
