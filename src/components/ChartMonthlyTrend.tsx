import React, { useMemo } from 'react';
import dayjs from 'dayjs';
import type { EChartsCoreOption } from 'echarts';
import { ThemeMode } from '../hooks/useTheme';
import { ActivityIndexItem } from '../types/activity';
import { EChartBox } from './EChartBox';

interface ChartMonthlyTrendProps {
  activities: ActivityIndexItem[];
  theme: ThemeMode;
}

export const ChartMonthlyTrend: React.FC<ChartMonthlyTrendProps> = ({ activities, theme }) => {
  const option = useMemo<EChartsCoreOption>(() => {
    const months: string[] = [];
    const now = dayjs().startOf('month');
    for (let i = 9; i >= -2; i--) {
      months.push(now.subtract(i, 'month').format('YYYY-MM'));
    }

    const startMap = new Map<string, number>(months.map((m) => [m, 0]));
    const endMap = new Map<string, number>(months.map((m) => [m, 0]));

    for (const act of activities) {
      const sm = act.start_date.slice(0, 7);
      if (startMap.has(sm)) startMap.set(sm, (startMap.get(sm) ?? 0) + 1);

      if (!act.is_long_term) {
        const em = act.end_date.slice(0, 7);
        if (endMap.has(em)) endMap.set(em, (endMap.get(em) ?? 0) + 1);
      }
    }

    const isDark = theme === 'dark';
    const textMain = isDark ? '#F5F5F7' : '#1D1D1F';
    const textMuted = isDark ? '#A1A1A6' : '#6E6E73';
    const splitLine = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#2C2C2E' : '#FFFFFF',
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
        textStyle: { color: textMain, fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: textMuted, fontSize: 12 },
      },
      grid: { left: 36, right: 20, top: 36, bottom: 28 },
      xAxis: {
        type: 'category',
        data: months.map((m) => m.slice(2)),
        axisLine: { lineStyle: { color: splitLine } },
        axisLabel: { color: textMuted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: textMuted, fontSize: 11 },
        splitLine: { lineStyle: { color: splitLine } },
      },
      series: [
        {
          name: '新上线活动',
          type: 'line',
          smooth: 0.3,
          symbolSize: 6,
          data: months.map((m) => startMap.get(m) ?? 0),
          itemStyle: { color: isDark ? '#2997FF' : '#0071E3' },
          lineStyle: { width: 2.5 },
        },
        {
          name: '到期活动',
          type: 'line',
          smooth: 0.3,
          symbolSize: 6,
          data: months.map((m) => endMap.get(m) ?? 0),
          itemStyle: { color: '#FF9F0A' },
          lineStyle: { width: 2.5, type: 'dashed' },
        },
      ],
    };
  }, [activities, theme]);

  return (
    <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">12 个月新上线与到期趋势</h3>
        <p className="text-xs text-faint mt-0.5">按活动开始月与到期月统计（不含长期有效活动到期）</p>
      </div>
      <EChartBox option={option} height={280} ariaLabel="近12个月新上线与到期活动双折线图" />
    </div>
  );
};
