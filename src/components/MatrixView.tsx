import React, { useMemo, useState } from 'react';
import clsx from 'clsx';
import { useFilters } from '../hooks/useFilters';
import {
  ACTIVITY_GROUPS,
  ActivityGroupKey,
  ActivityIndexItem,
  Bank,
  getPrimaryGroup,
} from '../types/activity';
import { BankBadge } from './Badges';
import { ChevronDownIcon } from './Icons';
import { EmptyState } from './States';

interface MatrixViewProps {
  activities: ActivityIndexItem[];
  banks: Bank[];
}

type ColorMode = 'count' | 'avg_score';

interface CellStats {
  count: number;
  avgScore: number | null;
}

const HEAT_CLASSES = [
  'bg-panel/80 dark:bg-white/[0.04] text-faint',
  'bg-[#E5F1FD] dark:bg-[#0071E3]/20 text-[#0051A8] dark:text-[#7CC0FF]',
  'bg-[#B9DAFA] dark:bg-[#0071E3]/38 text-[#004085] dark:text-[#B4DAFF]',
  'bg-[#6EB2F6] dark:bg-[#0071E3]/60 text-white',
  'bg-[#228BE6] dark:bg-[#0071E3]/80 text-white',
  'bg-[#0071E3] dark:bg-[#2997FF] text-white',
];

export const MatrixView: React.FC<MatrixViewProps> = ({ activities, banks }) => {
  const drillDownFromMatrix = useFilters((s) => s.drillDownFromMatrix);
  const resetFilters = useFilters((s) => s.resetFilters);

  const [colorMode, setColorMode] = useState<ColorMode>('count');
  const [collapsedTiers, setCollapsedTiers] = useState<Record<string, boolean>>({});

  const { rowsByTier, maxCount } = useMemo(() => {
    const bankStats = new Map<string, Record<ActivityGroupKey, { count: number; scoreSum: number; scoreNum: number }>>();

    const emptyRow = () => ({
      acquisition: { count: 0, scoreSum: 0, scoreNum: 0 },
      consumption: { count: 0, scoreSum: 0, scoreNum: 0 },
      points: { count: 0, scoreSum: 0, scoreNum: 0 },
      credit: { count: 0, scoreSum: 0, scoreNum: 0 },
      benefit: { count: 0, scoreSum: 0, scoreNum: 0 },
      scene: { count: 0, scoreSum: 0, scoreNum: 0 },
      festival: { count: 0, scoreSum: 0, scoreNum: 0 },
      other: { count: 0, scoreSum: 0, scoreNum: 0 },
    });

    for (const act of activities) {
      let row = bankStats.get(act.issuer_code);
      if (!row) {
        row = emptyRow();
        bankStats.set(act.issuer_code, row);
      }
      const grp = getPrimaryGroup(act);
      row[grp].count += 1;
      if (act.benefit.benefit_score != null) {
        row[grp].scoreSum += act.benefit.benefit_score;
        row[grp].scoreNum += 1;
      }
    }

    let highest = 1;
    const tiers: Array<{
      tier: 'T1' | 'T2' | 'T3';
      title: string;
      rows: Array<{ bank: Bank; total: number; cells: Record<ActivityGroupKey, CellStats> }>;
    }> = [
      { tier: 'T1', title: 'T1 核心（全国性银行）', rows: [] },
      { tier: 'T2', title: 'T2 重点（浙江省法人行）', rows: [] },
      { tier: 'T3', title: 'T3 长尾（城商 / 外资 / 宁波）', rows: [] },
    ];

    for (const bank of banks) {
      const raw = bankStats.get(bank.code);
      if (!raw) continue;
      const tierBucket = tiers.find((t) => t.tier === bank.tier);
      if (!tierBucket) continue;

      let total = 0;
      const cells = {} as Record<ActivityGroupKey, CellStats>;
      for (const grp of ACTIVITY_GROUPS) {
        const entry = raw[grp.key];
        total += entry.count;
        if (entry.count > highest) highest = entry.count;
        cells[grp.key] = {
          count: entry.count,
          avgScore: entry.scoreNum > 0 ? Math.round(entry.scoreSum / entry.scoreNum) : null,
        };
      }
      tierBucket.rows.push({ bank, total, cells });
    }

    for (const bucket of tiers) {
      bucket.rows.sort((a, b) => b.total - a.total);
    }

    return { rowsByTier: tiers, maxCount: highest };
  }, [activities, banks]);

  const getHeatClass = (cell: CellStats): string => {
    if (cell.count === 0) return HEAT_CLASSES[0];
    if (colorMode === 'avg_score') {
      if (cell.avgScore == null) return HEAT_CLASSES[1];
      const lvl = Math.min(5, Math.max(1, Math.ceil((cell.avgScore / 100) * 5)));
      return HEAT_CLASSES[lvl];
    }
    const lvl = Math.min(5, Math.max(1, Math.ceil((cell.count / maxCount) * 5)));
    return HEAT_CLASSES[lvl];
  };

  if (activities.length === 0) {
    return <EmptyState onReset={resetFilters} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted dark:text-[#A1A1A6]">
          按主活动类型归类统计，避免重复计数；点击任意非零格自动下钻至列表视图。
        </div>
        <div className="inline-flex items-center bg-panel dark:bg-[#1C1C1E] p-1 rounded-[10px] border border-black/[0.05] dark:border-white/10">
          <button
            type="button"
            onClick={() => setColorMode('count')}
            className={clsx(
              'px-3 py-1 rounded-[7px] text-xs font-medium transition',
              colorMode === 'count'
                ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                : 'text-muted hover:text-ink dark:hover:text-white'
            )}
          >
            按活动数量
          </button>
          <button
            type="button"
            onClick={() => setColorMode('avg_score')}
            className={clsx(
              'px-3 py-1 rounded-[7px] text-xs font-medium transition',
              colorMode === 'avg_score'
                ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                : 'text-muted hover:text-ink dark:hover:text-white'
            )}
          >
            按权益分均值
          </button>
        </div>
      </div>

      <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/10 bg-panel/60 dark:bg-white/[0.02]">
                <th className="px-4 py-3 text-xs font-semibold text-faint w-48">发卡银行</th>
                {ACTIVITY_GROUPS.map((grp) => (
                  <th key={grp.key} className="px-2 py-3 text-center text-xs font-semibold text-faint">
                    {grp.label}
                  </th>
                ))}
                <th className="px-3 py-3 text-right text-xs font-semibold text-faint w-16">合计</th>
              </tr>
            </thead>
            <tbody>
              {rowsByTier.map((bucket) => {
                if (bucket.rows.length === 0) return null;
                const collapsed = Boolean(collapsedTiers[bucket.tier]);
                return (
                  <React.Fragment key={bucket.tier}>
                    <tr className="bg-panel/40 dark:bg-white/[0.03] border-b border-black/[0.05] dark:border-white/[0.07]">
                      <td colSpan={ACTIVITY_GROUPS.length + 2} className="px-4 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedTiers((prev) => ({
                              ...prev,
                              [bucket.tier]: !prev[bucket.tier],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink dark:hover:text-[#F5F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                        >
                          <ChevronDownIcon
                            className={clsx('w-3.5 h-3.5 transition-transform', collapsed && '-rotate-90')}
                          />
                          <span>
                            {bucket.title}（{bucket.rows.length} 家）
                          </span>
                        </button>
                      </td>
                    </tr>

                    {!collapsed &&
                      bucket.rows.map(({ bank, total, cells }) => (
                        <tr
                          key={bank.code}
                          className="border-b last:border-b-0 border-black/[0.04] dark:border-white/[0.06]"
                        >
                          <td className="px-4 py-2.5 text-[13px]">
                            <BankBadge name={bank.name} bank={bank} />
                          </td>
                          {ACTIVITY_GROUPS.map((grp) => {
                            const cell = cells[grp.key];
                            const clickable = cell.count > 0;
                            const display =
                              cell.count === 0
                                ? '0'
                                : colorMode === 'avg_score'
                                  ? cell.avgScore != null
                                    ? `${cell.avgScore}`
                                    : '非数值'
                                  : `${cell.count}`;
                            return (
                              <td key={grp.key} className="p-1.5 text-center">
                                <button
                                  type="button"
                                  disabled={!clickable}
                                  onClick={() => drillDownFromMatrix(bank.code, grp.types)}
                                  title={
                                    clickable
                                      ? `${bank.short_name} · ${grp.label}：${cell.count} 条活动${
                                          cell.avgScore != null ? `，均分 ${cell.avgScore}` : ''
                                        }（点击下钻）`
                                      : '无活动'
                                  }
                                  className={clsx(
                                    'w-full h-9 rounded-[8px] text-xs font-semibold num transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                                    getHeatClass(cell),
                                    clickable ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
                                  )}
                                >
                                  {display}
                                </button>
                              </td>
                            );
                          })}
                          <td className="px-3 py-2.5 text-right num text-xs font-semibold text-ink dark:text-[#F5F5F7]">
                            {total}
                          </td>
                        </tr>
                      ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-end gap-2 text-[11px] text-faint">
        <span>{colorMode === 'count' ? '活动数：少' : '权益分均值：低'}</span>
        {HEAT_CLASSES.map((cls, i) => (
          <span key={i} className={clsx('w-4 h-3 rounded-[3px] inline-block', cls)} />
        ))}
        <span>{colorMode === 'count' ? '多' : '高'}</span>
      </div>
    </div>
  );
};
