import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { KpiMetrics } from '../hooks/useActivities';
import { DEFAULT_STATUSES, useFilters } from '../hooks/useFilters';

function useAnimatedNumber(target: number, duration = 400): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || prevRef.current === target) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const from = prevRef.current;
    const diff = target - from;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + diff * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      prevRef.current = target;
    };
  }, [target, duration]);

  return display;
}

interface KpiRowProps {
  kpi: KpiMetrics;
  onOpenHealth: () => void;
}

export const KpiRow: React.FC<KpiRowProps> = ({ kpi, onOpenHealth }) => {
  const statuses = useFilters((s) => s.statuses);
  const setStatuses = useFilters((s) => s.setStatuses);
  const onlyNew = useFilters((s) => s.onlyNew);
  const toggleOnlyNew = useFilters((s) => s.toggleOnlyNew);
  const setViewMode = useFilters((s) => s.setViewMode);

  const animTotal = useAnimatedNumber(kpi.totalNonEnded);
  const animActive = useAnimatedNumber(kpi.activeCount);
  const animBanks = useAnimatedNumber(kpi.coveredBanks);
  const animNew = useAnimatedNumber(kpi.newCount);
  const animEnding = useAnimatedNumber(kpi.endingSoonCount);

  const freshnessStatus =
    kpi.freshnessDays == null
      ? 'neutral'
      : kpi.freshnessDays > 14
        ? 'danger'
        : kpi.freshnessDays > 7
          ? 'warn'
          : 'ok';

  const freshnessText =
    kpi.freshnessDays == null
      ? '—'
      : kpi.freshnessDays === 0
        ? '今日更新'
        : `${kpi.freshnessDays} 天前`;

  const isOnlyEndingSoon = statuses.length === 1 && statuses[0] === 'ending_soon';
  const isOnlyActive = statuses.length === 1 && statuses[0] === 'active';

  const cards = [
    {
      key: 'total',
      label: '活动总数',
      sub: '不含已结束 · 环比 —',
      value: <span className="num">{animTotal}</span>,
      active: false,
      onClick: () => setStatuses(DEFAULT_STATUSES),
      accentClass: 'text-ink dark:text-[#F5F5F7]',
    },
    {
      key: 'active',
      label: '进行中',
      sub: '点击仅看进行中',
      value: <span className="num">{animActive}</span>,
      active: isOnlyActive,
      onClick: () => setStatuses(isOnlyActive ? DEFAULT_STATUSES : ['active']),
      accentClass: 'text-[#167934] dark:text-[#5EE07F]',
    },
    {
      key: 'banks',
      label: '覆盖银行',
      sub: `核心分母 ${kpi.targetBanks} 家（T1+T2）`,
      value: (
        <span className="num">
          {animBanks}
          <span className="text-base font-medium text-faint ml-1">/ {kpi.targetBanks}</span>
        </span>
      ),
      active: false,
      onClick: () => setViewMode('banks'),
      accentClass: 'text-ink dark:text-[#F5F5F7]',
    },
    {
      key: 'added',
      label: '近期新上线',
      sub: onlyNew ? '已筛选新活动，再次点击恢复' : '点击仅看近 3 天新增活动',
      value: <span className="num">{animNew}</span>,
      active: onlyNew,
      onClick: () => toggleOnlyNew(),
      accentClass: 'text-accent',
    },
    {
      key: 'ending',
      label: '7 天内到期',
      sub: isOnlyEndingSoon ? '再次点击恢复默认' : '点击筛选即将结束',
      value: <span className="num">{animEnding}</span>,
      active: isOnlyEndingSoon,
      onClick: () => setStatuses(isOnlyEndingSoon ? DEFAULT_STATUSES : ['ending_soon']),
      accentClass: kpi.endingSoonCount > 0 ? 'text-[#B36B00] dark:text-[#FFB340]' : 'text-ink dark:text-[#F5F5F7]',
    },
    {
      key: 'freshness',
      label: '数据新鲜度',
      sub: kpi.latestUpdatedAt ? `最近 ${kpi.latestUpdatedAt.slice(0, 10)}` : '暂无记录',
      value: <span className="text-xl sm:text-[22px] font-semibold tracking-tight">{freshnessText}</span>,
      active: false,
      onClick: onOpenHealth,
      accentClass:
        freshnessStatus === 'danger'
          ? 'text-danger'
          : freshnessStatus === 'warn'
            ? 'text-[#B36B00] dark:text-[#FFB340]'
            : 'text-[#167934] dark:text-[#5EE07F]',
    },
  ];

  return (
    <section aria-label="核心统计指标" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
      {cards.map((card) => (
        <button
          key={card.key}
          type="button"
          onClick={card.onClick}
          className={clsx(
            'text-left rounded-[18px] p-5 border transition duration-200 ease-apple focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            'bg-bg dark:bg-[#1C1C1E] shadow-apple dark:shadow-apple-dark',
            card.active
              ? 'border-accent ring-1 ring-accent/30'
              : 'border-black/[0.06] dark:border-white/10 hover:border-black/15 dark:hover:border-white/20'
          )}
        >
          <div className="text-xs font-medium text-muted dark:text-[#A1A1A6] flex items-center justify-between gap-2">
            <span>{card.label}</span>
          </div>
          <div className={clsx('mt-3 text-[28px] leading-none font-semibold tracking-tight', card.accentClass)}>
            {card.value}
          </div>
          <div className="mt-2.5 text-[11px] text-faint truncate">{card.sub}</div>
        </button>
      ))}
    </section>
  );
};
