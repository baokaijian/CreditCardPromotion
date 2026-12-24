import React, { useMemo } from 'react';
import type { EChartsCoreOption } from 'echarts';
import { ThemeMode } from '../hooks/useTheme';
import { ActivityIndexItem, Bank } from '../types/activity';
import { EChartBox } from './EChartBox';

interface ChartBankTopProps {
  activities: ActivityIndexItem[];
  banks: Bank[];
  theme: ThemeMode;
}

export const ChartBankTop: React.FC<ChartBankTopProps> = ({ activities, banks, theme }) => {
  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const option = useMemo<EChartsCoreOption>(() => {
    const map = new Map<string, { name: string; count: number; scoreSum: number; scoreNum: number }>();

    for (const act of activities) {
      const entry = map.get(act.issuer_code) ?? {
        name: bankMap.get(act.issuer_code)?.short_name ?? act.issuer_name,
        count: 0,
        scoreSum: 0,
        scoreNum: 0,
      };
      entry.count += 1;
      if (act.benefit.benefit_score != null) {
        entry.scoreSum += act.benefit.benefit_score;
        entry.scoreNum += 1;
      }
      map.set(act.issuer_code, entry);
    }

    // Sort by activity count desc, then avg benefit_score desc (PRD 5.4)
    const top10 = Array.from(map.values())
      .map((item) => ({
        ...item,
        avgScore: item.scoreNum > 0 ? Math.round(item.scoreSum / item.scoreNum) : 0,
      }))
      .sort((a, b) => b.count - a.count || b.avgScore - a.avgScore)
      .slice(0, 10)
      .reverse();

    const isDark = theme === 'dark';
    const textMain = isDark ? '#F5F5F7' : '#1D1D1F';
    const textMuted = isDark ? '#A1A1A6' : '#6E6E73';
    const splitLine = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: isDark ? '#2C2C2E' : '#FFFFFF',
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
        textStyle: { color: textMain, fontSize: 12 },
      },
      grid: { left: 84, right: 32, top: 10, bottom: 24 },
      xAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: textMuted, fontSize: 11 },
        splitLine: { lineStyle: { color: splitLine } },
      },
      yAxis: {
        type: 'category',
        data: top10.map((t) => t.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: textMain, fontSize: 12 },
      },
      series: [
        {
          name: '活动数',
          type: 'bar',
          barWidth: 14,
          data: top10.map((t) => t.count),
          itemStyle: {
            color: isDark ? '#2997FF' : '#0071E3',
            borderRadius: [0, 6, 6, 0],
          },
          label: {
            show: true,
            position: 'right',
            color: textMuted,
            fontSize: 11,
          },
        },
      ],
    };
  }, [activities, bankMap, theme]);

  return (
    <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">银行活动量 TOP 10</h3>
        <p className="text-xs text-faint mt-0.5">按活动数降序排列，同数量按权益分均值排序</p>
      </div>
      <EChartBox option={option} height={300} ariaLabel="银行活动量 TOP 10 横向柱状图" />
    </div>
  );
};
