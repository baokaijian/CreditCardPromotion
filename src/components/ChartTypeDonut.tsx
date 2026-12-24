import React, { useMemo } from 'react';
import type { EChartsCoreOption } from 'echarts';
import { ThemeMode } from '../hooks/useTheme';
import { ACTIVITY_GROUPS, ActivityIndexItem, getPrimaryGroup } from '../types/activity';
import { EChartBox } from './EChartBox';

interface ChartTypeDonutProps {
  activities: ActivityIndexItem[];
  theme: ThemeMode;
}

const PALETTE = ['#0071E3', '#32ADE6', '#5856D6', '#34C759', '#FF9F0A', '#FF375F', '#8E8E93', '#C7C7CC'];

export const ChartTypeDonut: React.FC<ChartTypeDonutProps> = ({ activities, theme }) => {
  const option = useMemo<EChartsCoreOption>(() => {
    const counts = new Map<string, number>();
    for (const grp of ACTIVITY_GROUPS) {
      counts.set(grp.key, 0);
    }
    for (const act of activities) {
      const grp = getPrimaryGroup(act);
      counts.set(grp, (counts.get(grp) ?? 0) + 1);
    }

    const data = ACTIVITY_GROUPS.map((grp) => ({
      name: grp.label,
      value: counts.get(grp.key) ?? 0,
    })).filter((d) => d.value > 0);

    const isDark = theme === 'dark';
    const textMain = isDark ? '#F5F5F7' : '#1D1D1F';
    const textMuted = isDark ? '#A1A1A6' : '#6E6E73';
    const borderColor = isDark ? '#1C1C1E' : '#FFFFFF';

    return {
      color: PALETTE,
      tooltip: {
        trigger: 'item',
        backgroundColor: isDark ? '#2C2C2E' : '#FFFFFF',
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
        textStyle: { color: textMain, fontSize: 12 },
        formatter: '{b}：{c} 条（{d}%）',
      },
      legend: {
        bottom: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: textMuted, fontSize: 12 },
      },
      title: {
        text: String(activities.length),
        subtext: '活动总数',
        left: 'center',
        top: '36%',
        textStyle: { fontSize: 28, fontWeight: 600, color: textMain },
        subtextStyle: { fontSize: 12, color: textMuted },
      },
      series: [
        {
          name: '主类型分布',
          type: 'pie',
          radius: ['54%', '74%'],
          center: ['50%', '43%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor, borderWidth: 2 },
          label: { show: false },
          emphasis: {
            label: { show: false },
          },
          data,
        },
      ],
    };
  }, [activities, theme]);

  return (
    <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">活动主类型分布</h3>
        <p className="text-xs text-faint mt-0.5">按每条活动首位主类型计数，避免重复统计</p>
      </div>
      <EChartBox option={option} height={300} ariaLabel="活动主类型分布环形图" />
    </div>
  );
};
