import React, { useEffect, useState } from 'react';
import { DataHealth } from './components/DataHealth';
import { DetailDrawer } from './components/DetailDrawer';
import { Header } from './components/layout/Header';
import { MyCardsModal } from './components/MyCardsModal';
import { ErrorState, LoadingSkeleton } from './components/States';
import { useData } from './hooks/useData';
import { useFilters } from './hooks/useFilters';
import { useTheme } from './hooks/useTheme';
import { Dashboard } from './pages/Dashboard';

type AppRoute = 'dashboard' | 'health';

function getRouteFromHash(): AppRoute {
  return window.location.hash === '#/health' ? 'health' : 'dashboard';
}

export const App: React.FC = () => {
  const { manifest, activities, communityActivities, banks, syncLog, loading, error, fromCache, reload } =
    useData();
  const { theme, toggleTheme } = useTheme();
  const openDetail = useFilters((s) => s.openDetail);
  const [route, setRoute] = useState<AppRoute>(getRouteFromHash);

  useEffect(() => {
    const onHashChange = () => setRoute(getRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: AppRoute) => {
    const targetHash = next === 'health' ? '#/health' : '';
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg dark:bg-black text-ink dark:text-[#F5F5F7]">
      <Header
        route={route}
        onNavigate={navigate}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <div className="flex-1">
        {loading ? (
          <LoadingSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : route === 'health' ? (
          <DataHealth
            manifest={manifest}
            activities={activities}
            banks={banks}
            syncLog={syncLog}
            onInspectActivity={(id, code) => openDetail(id, code)}
            onBack={() => navigate('dashboard')}
          />
        ) : (
          <Dashboard
            manifest={manifest}
            activities={activities}
            communityActivities={communityActivities}
            banks={banks}
            theme={theme}
            fromCache={fromCache}
            onOpenHealth={() => navigate('health')}
          />
        )}
      </div>

      <DetailDrawer banks={banks} />
      <MyCardsModal banks={banks} activities={activities} />

      <footer className="border-t border-black/[0.06] dark:border-white/10 pt-5 safe-pb">
        <div className="max-w-[1360px] mx-auto safe-px sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-faint">
          <span className="num">
            {manifest
              ? `银行官方活动 ${manifest.total_activities} 条（进行中 ${manifest.active_activities} 条 · 已下线 ${manifest.offline_activities_count ?? 0} 条）· 社区参考 ${manifest.community_activities_count ?? communityActivities.length} 条，最近同步 ${manifest.daily_sync?.last_run_at.slice(0, 16).replace('T', ' ') ?? manifest.last_updated}`
              : '信用卡活动统计看板'}
          </span>
          <span>不采集个人数据 · 权益分为估算值 · 活动金额、费率与规则以银行官方公告为准</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
