import React, { Suspense, lazy } from 'react';
import { ActivityTable } from '../components/ActivityTable';
import { BankSummaryView } from '../components/BankSummaryView';
import { CompareBar } from '../components/CompareBar';
import { FilterBar } from '../components/FilterBar';
import { KpiRow } from '../components/KpiRow';
import { MatrixView } from '../components/MatrixView';
import { MyCardsView } from '../components/MyCardsView';
import { NewActivityBanner } from '../components/NewActivityBanner';
import { EmptyState } from '../components/States';
import { TimelineView } from '../components/TimelineView';
import { useActivities } from '../hooks/useActivities';
import { useFilters } from '../hooks/useFilters';
import { ThemeMode } from '../hooks/useTheme';
import { ActivityIndexItem, Bank, DataManifest } from '../types/activity';

const ChartsView = lazy(() => import('../components/ChartsView'));

interface DashboardProps {
  manifest: DataManifest | null;
  activities: ActivityIndexItem[];
  banks: Bank[];
  theme: ThemeMode;
  fromCache: boolean;
  onOpenHealth: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  manifest,
  activities,
  banks,
  theme,
  fromCache,
  onOpenHealth,
}) => {
  const viewMode = useFilters((s) => s.viewMode);
  const resetFilters = useFilters((s) => s.resetFilters);
  const { newActivitiesInScope, sortedActivities, excludedNingboCount, kpi } = useActivities(
    activities,
    banks,
    manifest
  );

  return (
    <main className="max-w-[1360px] mx-auto safe-px sm:px-6 py-4 sm:py-8 space-y-4 sm:space-y-5">
      {fromCache && (
        <div className="rounded-[12px] bg-warn/15 text-[#9E5E00] dark:text-[#FFB340] px-4 py-2.5 text-xs">
          当前处于离线缓存模式，展示最近一次成功加载的本地数据快照。
        </div>
      )}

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
    </main>
  );
};
