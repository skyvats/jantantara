import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { useAppStore } from '../../store/useAppStore';

interface EChartBoxProps {
  option: echarts.EChartsCoreOption;
  height?: number;
  ariaLabel: string;
}

export function EChartBox({ option, height = 280, ariaLabel }: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const theme = useAppStore((s) => s.theme);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el);
    chartRef.current = instance;

    const ro = new ResizeObserver(() => {
      instance.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance) return;
    const isDark = theme === 'dark';
    instance.setOption(
      {
        backgroundColor: 'transparent',
        textStyle: {
          fontFamily: '"DM Sans", sans-serif',
          color: isDark ? '#CBD5E1' : '#334155',
        },
        ...option,
      },
      true
    );
  }, [option, theme]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      style={{ height: `${height}px`, width: '100%' }}
    />
  );
}
