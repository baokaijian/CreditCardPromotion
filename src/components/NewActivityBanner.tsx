import React from 'react';
import clsx from 'clsx';
import { useFilters } from '../hooks/useFilters';
import { ActivityIndexItem, Bank, DataManifest } from '../types/activity';
import { ArrowRightIcon } from './Icons';

interface NewActivityBannerProps {
  newActivities: ActivityIndexItem[];
  banks: Bank[];
  manifest: DataManifest | null;
}

export const NewActivityBanner: React.FC<NewActivityBannerProps> = ({
  newActivities,
  banks,
  manifest,
}) => {
  const onlyNew = useFilters((s) => s.onlyNew);
  const toggleOnlyNew = useFilters((s) => s.toggleOnlyNew);
  const openDetail = useFilters((s) => s.openDetail);

  const bankShortMap = new Map(banks.map((b) => [b.code, b.short_name]));
  const syncInfo = manifest?.daily_sync;
  const offlineCount = syncInfo?.total_offline_count ?? manifest?.offline_activities_count ?? 0;
  const lastSyncStr = syncInfo?.last_run_at
    ? syncInfo.last_run_at.slice(0, 16).replace('T', ' ')
    : manifest?.generated_at.slice(0, 16).replace('T', ' ') ?? '—';

  if (newActivities.length === 0 && !syncInfo) return null;

  return (
    <section
      aria-label="每日更新与新活动速递"
      className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-accent/25 dark:border-accent/35 shadow-apple dark:shadow-apple-dark p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent text-white px-2.5 py-0.5 text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-white" aria-hidden="true" />
            新活动动态
          </span>
          <h2 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">
            {newActivities.length > 0 ? (
              <>
                当前口径近 3 天新上线 <span className="num text-accent">{newActivities.length}</span> 条真实银行活动
              </>
            ) : (
              '当前口径近期暂无新增活动'
            )}
          </h2>
          <span className="text-xs text-faint num">
            每日定时巡检：{lastSyncStr} · 已自动下线过期活动 {offlineCount} 条
          </span>
        </div>

        {newActivities.length > 0 && (
          <button
            type="button"
            onClick={toggleOnlyNew}
            className={clsx(
              'h-8 px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              onlyNew
                ? 'bg-accent text-white'
                : 'bg-accent/10 text-accent hover:bg-accent/15'
            )}
          >
            <span>{onlyNew ? '已筛选：仅看新活动（点击恢复）' : '只看新活动'}</span>
            {!onlyNew && <ArrowRightIcon className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {newActivities.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {newActivities.slice(0, 6).map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => openDetail(act.id, act.issuer_code)}
              className="shrink-0 max-w-[260px] rounded-[10px] bg-panel dark:bg-white/[0.06] hover:bg-black/[0.06] dark:hover:bg-white/[0.12] px-3 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-accent shrink-0">
                  {bankShortMap.get(act.issuer_code) ?? act.issuer_name}
                </span>
                <span className="text-faint num">{act.created_at.slice(5, 10)}</span>
              </div>
              <div className="text-xs font-medium text-ink dark:text-[#F5F5F7] truncate mt-0.5">
                {act.title}
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
