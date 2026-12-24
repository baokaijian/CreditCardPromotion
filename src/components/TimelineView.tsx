import React, { useMemo } from 'react';
import { useFilters } from '../hooks/useFilters';
import { formatAreaLabel } from '../lib/scope';
import { daysUntilEnd } from '../lib/status';
import { ACTIVITY_TYPE_LABELS, ActivityIndexItem, Bank } from '../types/activity';
import { BankBadge, ConfidenceBadge, StatusBadge } from './Badges';
import { EmptyState } from './States';

interface TimelineViewProps {
  activities: ActivityIndexItem[];
  banks: Bank[];
}

export const TimelineView: React.FC<TimelineViewProps> = ({ activities, banks }) => {
  const openDetail = useFilters((s) => s.openDetail);
  const resetFilters = useFilters((s) => s.resetFilters);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const endingGroups = useMemo(() => {
    const items = activities
      .filter((a) => a.status === 'ending_soon')
      .sort((a, b) => a.end_date.localeCompare(b.end_date));

    const map = new Map<string, ActivityIndexItem[]>();
    for (const item of items) {
      const list = map.get(item.end_date) ?? [];
      list.push(item);
      map.set(item.end_date, list);
    }
    return Array.from(map.entries());
  }, [activities]);

  const upcomingAndNewGroups = useMemo(() => {
    const items = activities
      .filter((a) => a.status === 'upcoming' || a.status === 'active')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 14);

    const map = new Map<string, ActivityIndexItem[]>();
    for (const item of items) {
      const dateKey = item.status === 'upcoming' ? item.start_date : item.created_at.slice(0, 10);
      const list = map.get(dateKey) ?? [];
      list.push(item);
      map.set(dateKey, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [activities]);

  if (activities.length === 0) {
    return <EmptyState onReset={resetFilters} />;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Ending Soon */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">7 天内即将到期</h3>
            <p className="text-xs text-faint mt-0.5">按截止日期正序排列，点击查看活动详情</p>
          </div>
          <span className="num text-xs font-semibold px-2.5 py-1 rounded-full bg-warn/15 text-[#9E5E00] dark:text-[#FFB340]">
            {endingGroups.reduce((acc, [, arr]) => acc + arr.length, 0)} 条
          </span>
        </div>

        {endingGroups.length === 0 ? (
          <p className="py-10 text-center text-xs text-faint">当前筛选条件下暂无 7 天内到期活动</p>
        ) : (
          <div className="space-y-4">
            {endingGroups.map(([endDate, list]) => {
              const remain = daysUntilEnd(endDate);
              return (
                <div key={endDate} className="relative pl-4 border-l-2 border-warn/40 space-y-2">
                  <div className="text-xs font-semibold text-[#9E5E00] dark:text-[#FFB340] num">
                    {endDate} · {remain <= 0 ? '今日截止' : `剩余 ${remain} 天`}
                  </div>
                  {list.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => openDetail(act.id, act.issuer_code)}
                      className="w-full text-left rounded-[12px] bg-panel/70 dark:bg-white/[0.04] hover:bg-panel dark:hover:bg-white/[0.08] p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <BankBadge name={act.issuer_name} bank={bankMap.get(act.issuer_code)} />
                        <span className="num text-xs font-semibold text-ink dark:text-[#F5F5F7]">
                          分 {act.benefit.benefit_score ?? '—'}
                        </span>
                      </div>
                      <div className="mt-1 text-[13px] font-medium text-ink dark:text-[#F5F5F7]">
                        {act.title}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-faint">
                        <span>{ACTIVITY_TYPE_LABELS[act.activity_types[0]]}</span>
                        <span>·</span>
                        <span>{formatAreaLabel(act)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Upcoming & Recently Added */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">即将开始与近期新上线</h3>
            <p className="text-xs text-faint mt-0.5">按开始日 / 入库日期分组追踪动态</p>
          </div>
          <span className="num text-xs font-semibold px-2.5 py-1 rounded-full bg-info/12 text-[#0062B8] dark:text-[#64B5FF]">
            {upcomingAndNewGroups.reduce((acc, [, arr]) => acc + arr.length, 0)} 条
          </span>
        </div>

        <div className="space-y-4">
          {upcomingAndNewGroups.map(([dateKey, list]) => (
            <div key={dateKey} className="relative pl-4 border-l-2 border-accent/35 space-y-2">
              <div className="text-xs font-semibold text-accent num">{dateKey}</div>
              {list.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => openDetail(act.id, act.issuer_code)}
                  className="w-full text-left rounded-[12px] bg-panel/70 dark:bg-white/[0.04] hover:bg-panel dark:hover:bg-white/[0.08] p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <div className="flex items-center justify-between gap-2">
                    <BankBadge name={act.issuer_name} bank={bankMap.get(act.issuer_code)} />
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={act.status} compact />
                      <ConfidenceBadge level={act.confidence.level} />
                    </div>
                  </div>
                  <div className="mt-1 text-[13px] font-medium text-ink dark:text-[#F5F5F7]">
                    {act.title}
                  </div>
                  <div className="mt-1 text-xs text-muted dark:text-[#A1A1A6] truncate">
                    {act.summary}
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
