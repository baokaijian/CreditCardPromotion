import React, { Suspense, lazy } from 'react';
import clsx from 'clsx';
import { ActivityTable } from '../components/ActivityTable';
import { BankSummaryView } from '../components/BankSummaryView';
import { CommunityView } from '../components/CommunityView';
import { CompareBar } from '../components/CompareBar';
import { FilterBar } from '../components/FilterBar';
import { KpiRow } from '../components/KpiRow';
import { MatrixView } from '../components/MatrixView';
import { MyCardsView } from '../components/MyCardsView';
import { NewActivityBanner } from '../components/NewActivityBanner';
import { EmptyState } from '../components/States';
import { TimelineView } from '../components/TimelineView';
import { useActivities } from '../hooks/useActivities';
import { useCommunityNotes } from '../hooks/useCommunityNotes';
import { useFilters } from '../hooks/useFilters';
import { ThemeMode } from '../hooks/useTheme';
import { ActivityIndexItem, Bank, CommunityActivity, DataManifest } from '../types/activity';

const ChartsView = lazy(() => import('../components/ChartsView'));

interface DashboardProps {
  manifest: DataManifest | null;
  activities: ActivityIndexItem[];
  communityActivities: CommunityActivity[];
  banks: Bank[];
  theme: ThemeMode;
  fromCache: boolean;
  onOpenHealth: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  manifest,
  activities,
  communityActivities,
  banks,
  theme,
  fromCache,
  onOpenHealth,
}) => {
  const viewMode = useFilters((s) => s.viewMode);
  const openCommunity = useFilters((s) => s.openCommunity);
  const returnToOfficial = useFilters((s) => s.returnToOfficial);
  const resetFilters = useFilters((s) => s.resetFilters);
  const userNotesCount = useCommunityNotes((s) => s.notes.length);
  const { newActivitiesInScope, sortedActivities, excludedNingboCount, kpi } = useActivities(
    activities,
    banks,
    manifest
  );

  const isCommunity = viewMode === 'community';
  const activeOfficialCount = manifest?.active_activities ?? activities.filter((a) => a.status !== 'ended').length;
  const activeCommunityCount =
    communityActivities.filter((c) => c.status !== 'ended').length + userNotesCount;

  return (
    <main className="max-w-[1360px] mx-auto safe-px sm:px-6 py-4 sm:py-8 space-y-4 sm:space-y-5">
      {fromCache && (
        <div className="rounded-[12px] bg-warn/15 text-[#9E5E00] dark:text-[#FFB340] px-4 py-2.5 text-xs">
          当前处于离线缓存模式，展示最近一次成功加载的本地数据快照。
        </div>
      )}

      {/* Top-Level Channel Switcher: Strictly Separate Official Activities vs Community Reference */}
      <div
        role="tablist"
        aria-label="活动信息来源切换"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-panel/80 dark:bg-[#1C1C1E] p-1.5 border border-black/[0.06] dark:border-white/10"
      >
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            role="tab"
            aria-selected={!isCommunity}
            onClick={returnToOfficial}
            className={clsx(
              'min-h-[40px] sm:min-h-[36px] px-3.5 sm:px-4 rounded-[12px] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              !isCommunity
                ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                : 'text-muted dark:text-[#A1A1A6] hover:text-ink dark:hover:text-white'
            )}
          >
            <span>银行官方活动</span>
            <span
              className={clsx(
                'num text-[11px] px-1.5 py-0.5 rounded-full',
                !isCommunity
                  ? 'bg-accent/12 text-accent'
                  : 'bg-black/[0.06] dark:bg-white/10 text-faint'
              )}
            >
              {activeOfficialCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isCommunity}
            onClick={() => openCommunity(null)}
            className={clsx(
              'min-h-[40px] sm:min-h-[36px] px-3.5 sm:px-4 rounded-[12px] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              isCommunity
                ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                : 'text-muted dark:text-[#A1A1A6] hover:text-ink dark:hover:text-white'
            )}
          >
            <span>社区情报参考</span>
            <span
              className={clsx(
                'num text-[11px] px-1.5 py-0.5 rounded-full',
                isCommunity
                  ? 'bg-warn/20 text-[#9E5E00] dark:text-[#FFB340]'
                  : 'bg-black/[0.06] dark:bg-white/10 text-faint'
              )}
            >
              {activeCommunityCount}
            </span>
          </button>
        </div>

        <span className="hidden md:inline text-xs text-faint pr-2.5">
          {isCommunity
            ? '飞客 / 值得买 / 我爱卡 / 卡友实测（独立展示，不混入官方统计）'
            : '仅统计银行官网公开活动与每日核验期限数据'}
        </span>
      </div>

      {isCommunity ? (
        <div className="pb-16">
          <CommunityView communityActivities={communityActivities} banks={banks} />
        </div>
      ) : (
        <>
          <NewActivityBanner
            newActivities={newActivitiesInScope}
            banks={banks}
            manifest={manifest}
          />

          <KpiRow kpi={kpi} onOpenHealth={onOpenHealth} />

          <FilterBar banks={banks} totalMatched={sortedActivities.length} />

          <div className="pb-16">
            {viewMode === 'banks' && (
              <BankSummaryView
                activities={sortedActivities}
                communityActivities={communityActivities}
                banks={banks}
                excludedNingboCount={excludedNingboCount}
              />
            )}

            {viewMode === 'my_cards' && (
              <MyCardsView
                activities={sortedActivities}
                banks={banks}
                excludedNingboCount={excludedNingboCount}
              />
            )}

            {viewMode === 'list' && (
              <ActivityTable
                activities={sortedActivities}
                banks={banks}
                excludedNingboCount={excludedNingboCount}
              />
            )}

            {viewMode === 'matrix' && <MatrixView activities={sortedActivities} banks={banks} />}

            {viewMode === 'charts' &&
              (sortedActivities.length === 0 ? (
                <EmptyState onReset={resetFilters} />
              ) : (
                <Suspense
                  fallback={
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-pulse">
                      <div className="h-[360px] rounded-[18px] bg-panel dark:bg-[#1C1C1E]" />
                      <div className="h-[360px] rounded-[18px] bg-panel dark:bg-[#1C1C1E]" />
                    </div>
                  }
                >
                  <ChartsView activities={sortedActivities} banks={banks} theme={theme} />
                </Suspense>
              ))}

            {viewMode === 'timeline' && <TimelineView activities={sortedActivities} banks={banks} />}
          </div>

          <CompareBar allActivities={activities} banks={banks} />
        </>
      )}
    </main>
  );
};
