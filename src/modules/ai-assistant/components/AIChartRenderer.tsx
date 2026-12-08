import { useMemo } from 'react';
import type * as echarts from 'echarts';
import { EChartBox } from '../../../components/charts/EChartBox';
import { useAppStore } from '../../../store/useAppStore';
import type {
  AIChartVisualizationData,
  AIPieVisualizationData,
  AITableVisualizationData,
  AIVisualization,
} from '../types/ai';

const PALETTE = ['#0F4C5C', '#D9531E', '#0284C7', '#059669', '#D97706', '#6366F1'];

function isTableData(data: unknown): data is AITableVisualizationData {
  return (
    Boolean(data) &&
    typeof data === 'object' &&
    Array.isArray((data as AITableVisualizationData).columns) &&
    Array.isArray((data as AITableVisualizationData).rows)
  );
}

function isChartData(data: unknown): data is AIChartVisualizationData {
  return (
    Boolean(data) &&
    typeof data === 'object' &&
    Array.isArray((data as AIChartVisualizationData).categories) &&
    Array.isArray((data as AIChartVisualizationData).series)
  );
}

function isPieData(data: unknown): data is AIPieVisualizationData {
  return Boolean(data) && typeof data === 'object' && Array.isArray((data as AIPieVisualizationData).slices);
}

export function AIChartRenderer({ visualization }: { visualization: AIVisualization }) {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';

  const chartOption = useMemo<echarts.EChartsCoreOption | null>(() => {
    if (!visualization || visualization.type === 'none' || visualization.type === 'table' || !visualization.data) {
      return null;
    }

    const labelColor = isDark ? '#CBD5E1' : '#334155';
    const gridLineColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';

    if (visualization.type === 'pie' && isPieData(visualization.data)) {
      return {
        tooltip: { trigger: 'item' },
        legend: {
          bottom: 0,
          textStyle: { color: labelColor, fontSize: 11 },
        },
        series: [
          {
            name: visualization.data.title || 'Distribution',
            type: 'pie',
            radius: ['42%', '70%'],
            center: ['50%', '44%'],
            itemStyle: { borderRadius: 4 },
            label: { color: labelColor, fontSize: 11 },
            data: visualization.data.slices.map((s, idx) => ({
              name: s.name,
              value: s.value,
              itemStyle: { color: s.color || PALETTE[idx % PALETTE.length] },
            })),
          },
        ],
      };
    }

    if ((visualization.type === 'bar' || visualization.type === 'line') && isChartData(visualization.data)) {
      const seriesType = visualization.type;
      return {
        tooltip: { trigger: 'axis' },
        legend: {
          top: 0,
          textStyle: { color: labelColor, fontSize: 11 },
        },
        grid: { left: 48, right: 20, top: 36, bottom: 44 },
        xAxis: {
          type: 'category',
          data: visualization.data.categories,
          axisLabel: {
            color: labelColor,
            fontSize: 11,
            interval: 0,
            rotate: visualization.data.categories.length > 5 ? 20 : 0,
          },
          axisLine: { lineStyle: { color: gridLineColor } },
        },
        yAxis: {
          type: 'value',
          name: visualization.data.yLabel || undefined,
          axisLabel: { color: labelColor, fontSize: 11 },
          splitLine: { lineStyle: { color: gridLineColor } },
        },
        series: visualization.data.series.map((ser, idx) => ({
          name: ser.name,
          type: seriesType,
          data: ser.data,
          smooth: seriesType === 'line',
          itemStyle: {
            color: ser.color || PALETTE[idx % PALETTE.length],
            borderRadius: seriesType === 'bar' ? [4, 4, 0, 0] : 0,
          },
        })),
      };
    }

    return null;
  }, [isDark, visualization]);

  if (!visualization || visualization.type === 'none' || !visualization.data) {
    return null;
  }

  if (visualization.type === 'table' && isTableData(visualization.data)) {
    return (
      <div className="neu-inset p-3.5 overflow-x-auto">
        {visualization.data.title && (
          <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface mb-2">
            {visualization.data.title}
          </div>
        )}
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
              {visualization.data.columns.map((col, idx) => (
                <th
                  key={`${col}-${idx}`}
                  className="py-2 pr-4 font-mono text-mono-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
            {visualization.data.rows.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className="py-2 pr-4 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface tabular-nums"
                  >
                    {cell === null || cell === undefined ? 'Not Available' : String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (!chartOption) return null;

  const title =
    (visualization.data as { title?: string }).title || 'Grounded AI Analytical Visualization';

  return (
    <div className="neu-inset p-3.5 flex flex-col gap-2">
      <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
        {title}
      </div>
      <EChartBox option={chartOption} height={260} ariaLabel={title} />
    </div>
  );
}
