import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { BankSummaryView } from '../components/BankSummaryView';
import { CommunityView } from '../components/CommunityView';
import { CompareBar } from '../components/CompareBar';
import { FilterBar } from '../components/FilterBar';
import {
  ArrowRightIcon,
  ChevronDownIcon,
  CloseIcon,
  FilterIcon,
  ResetIcon,
  SearchIcon,
} from '../components/Icons';
import { MatrixView } from '../components/MatrixView';
import { MyCardsView } from '../components/MyCardsView';
import { QuickBrowseList } from '../components/QuickBrowseList';
import { EmptyState } from '../components/States';
import { TimelineView } from '../components/TimelineView';
import { useActivities } from '../hooks/useActivities';
import { useCommunityNotes } from '../hooks/useCommunityNotes';
import { DEFAULT_STATUSES, useFilters } from '../hooks/useFilters';
import { useMyCards } from '../hooks/useMyCards';
import { ThemeMode } from '../hooks/useTheme';
import { filterCommunityActivities } from '../lib/communityQuery';
import {
  ActivityIndexItem,
  ActivityType,
  Bank,
  CommunityActivity,
  DataManifest,
  SourceChannel,
  ViewMode,
} from '../types/activity';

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

const HOT_KEYWORDS = ['境外返现', '新户礼', '多倍积分', '满减', '百夫长', '加油'];

const POPULAR_BANK_CODES = ['CMB', 'AMEX', 'UNIONPAY', 'VISA', 'MASTERCARD', 'ICBC', 'CCB', 'ABC', 'BOC', 'CITICB', 'CIB'];

const QUICK_TYPE_PILLS: Array<{ key: string; label: string; types: ActivityType[] }> = [
  { key: 'all', label: '全部类型', types: [] },
  { key: 'cashback', label: '消费返现', types: ['cashback'] },
  { key: 'discount', label: '满减 / 立减', types: ['threshold_reduction', 'merchant', 'online'] },
  { key: 'new_card', label: '新户 / 首刷', types: ['new_card', 'first_spend'] },
  { key: 'points', label: '多倍积分', types: ['points_multiplier', 'points_exchange'] },
  { key: 'overseas', label: '境外 / 海淘', types: ['overseas'] },
  { key: 'travel', label: '贵宾厅 / 商旅', types: ['lounge', 'travel'] },
  { key: 'life', label: '餐饮 / 加油', types: ['dining', 'fuel', 'supermarket'] },
];

const ANALYTICS_MODES: Array<{ value: ViewMode; label: string }> = [
  { value: 'matrix', label: '银行×类型矩阵' },
  { value: 'charts', label: '统计图表' },
  { value: 'timeline', label: '时间轴视图' },
];

export const Dashboard: React.FC<DashboardProps> = ({
  manifest,
  activities,
  communityActivities,
  banks,
  theme,
  fromCache,
  onOpenHealth,
}) => {
  const channel = useFilters((s) => s.channel);
  const setChannel = useFilters((s) => s.setChannel);
  const viewMode = useFilters((s) => s.viewMode);
  const setViewMode = useFilters((s) => s.setViewMode);
  const search = useFilters((s) => s.search);
  const setSearch = useFilters((s) => s.setSearch);
  const selectedBanks = useFilters((s) => s.banks);
  const toggleBank = useFilters((s) => s.toggleBank);
  const setBanks = useFilters((s) => s.setBanks);
  const selectedTypes = useFilters((s) => s.types);
  const setTypes = useFilters((s) => s.setTypes);
  const statuses = useFilters((s) => s.statuses);
  const setStatuses = useFilters((s) => s.setStatuses);
  const onlyNew = useFilters((s) => s.onlyNew);
  const toggleOnlyNew = useFilters((s) => s.toggleOnlyNew);
  const minScore = useFilters((s) => s.minScore);
  const timePreset = useFilters((s) => s.timePreset);
  const resetFilters = useFilters((s) => s.resetFilters);

  const myCards = useMyCards((s) => s.cards);
  const myBankCodes = useMemo(() => new Set(myCards.map((c) => c.bankCode)), [myCards]);
  const userNotes = useCommunityNotes((s) => s.notes);

  const [inputVal, setInputVal] = useState(search);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [allBanksOpen, setAllBanksOpen] = useState(false);
  const [bankPickerQuery, setBankPickerQuery] = useState('');

  const analyticsRef = useRef<HTMLDivElement>(null);
  const bankPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputVal(search);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (inputVal !== search) setSearch(inputVal);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [inputVal, search, setSearch]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (analyticsRef.current && !analyticsRef.current.contains(e.target as Node)) {
        setAnalyticsOpen(false);
      }
      if (bankPickerRef.current && !bankPickerRef.current.contains(e.target as Node)) {
        setAllBanksOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAnalyticsOpen(false);
        setAllBanksOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);
  const activeBanks = useMemo(() => banks.filter((b) => b.active), [banks]);

  const { sortedActivities, excludedNingboCount, kpi } = useActivities(activities, banks, manifest);

  // Live community match count synced to the exact same unified search & bank filter!
  const allCommunity = useMemo(
    () => [...userNotes, ...communityActivities],
    [userNotes, communityActivities]
  );

  const matchedCommunity = useMemo(
    () =>
      filterCommunityActivities(
        allCommunity,
        {
          search,
          banks: selectedBanks,
          platform: 'all',
          category: 'all',
          onlyMyBanks: false,
          myBankCodes,
          showEnded: false,
        },
        bankMap
      ),
    [allCommunity, search, selectedBanks, myBankCodes, bankMap]
  );

  // Quick bank pills: prioritize user's held banks + currently selected banks + popular banks
  const quickBankList = useMemo(() => {
    const orderedCodes: string[] = [];
    const seen = new Set<string>();
    const pushCode = (code: string) => {
      if (!seen.has(code) && bankMap.has(code)) {
        seen.add(code);
        orderedCodes.push(code);
      }
    };
    for (const c of selectedBanks) pushCode(c);
    for (const c of myBankCodes) pushCode(c);
    for (const c of POPULAR_BANK_CODES) pushCode(c);
    return orderedCodes.slice(0, 10).map((c) => bankMap.get(c)!);
  }, [selectedBanks, myBankCodes, bankMap]);

  const pickerBanks = useMemo(() => {
    const q = bankPickerQuery.trim().toLowerCase();
    return activeBanks.filter((b) => {
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.short_name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q)
      );
    });
  }, [activeBanks, bankPickerQuery]);

  const isDefaultStatus =
    statuses.length === DEFAULT_STATUSES.length &&
    DEFAULT_STATUSES.every((s) => statuses.includes(s));

  const hasAnyFilter =
    Boolean(search.trim()) ||
    selectedBanks.length > 0 ||
    selectedTypes.length > 0 ||
    !isDefaultStatus ||
    onlyNew ||
    minScore > 0 ||
    timePreset !== 'all';

  const isAnalyticsMode = viewMode === 'matrix' || viewMode === 'charts' || viewMode === 'timeline';
  const isOnlyEndingSoon = statuses.length === 1 && statuses[0] === 'ending_soon';

  const matchesTypePill = (pillTypes: ActivityType[]) => {
    if (pillTypes.length === 0) return selectedTypes.length === 0;
    return (
      selectedTypes.length === pillTypes.length &&
      pillTypes.every((t) => selectedTypes.includes(t))
    );
  };

  const renderOfficialSection = (splitPreview = false) => {
    if (splitPreview) {
      return (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink dark:text-[#F5F5F7]">
                银行官方活动
              </h2>
              <span className="num text-xs px-2 py-0.5 rounded-full bg-accent/12 text-accent font-semibold">
                {sortedActivities.length}
              </span>
              <span className="text-xs text-faint hidden sm:inline">
                银行官网公开细则 · 每日核验期限
              </span>
            </div>
            <button
              type="button"
              onClick={() => setChannel('official')}
              className="text-xs font-medium text-accent hover:underline inline-flex items-center gap-1"
            >
              <span>展开全部官方视图</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <QuickBrowseList
            activities={sortedActivities}
            banks={banks}
            excludedNingboCount={excludedNingboCount}
            maxItems={6}
            onShowAll={() => setChannel('official')}
          />
        </section>
      );
    }

    return (
      <div className="space-y-4">
        {/* Clean Official Everyday Bar: 3 Primary Tabs + Compact Analytics Dropdown + Quick Type Pills */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center bg-panel dark:bg-[#1C1C1E] p-1 rounded-[12px] border border-black/[0.06] dark:border-white/10">
                {(
                  [
                    { value: 'list', label: '活动列表' },
                    { value: 'banks', label: '按银行看' },
                    {
                      value: 'my_cards',
                      label: myCards.length > 0 ? `适合我的 (${myCards.length}卡)` : '适合我的',
                    },
                  ] as Array<{ value: ViewMode; label: string }>
                ).map((tab) => {
                  const active = viewMode === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setViewMode(tab.value)}
                      className={clsx(
                        'h-8 px-3 rounded-[9px] text-xs font-medium transition whitespace-nowrap',
                        active
                          ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                          : 'text-muted hover:text-ink dark:hover:text-white'
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Collapsible Analytics Modes */}
              <div ref={analyticsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAnalyticsOpen((v) => !v)}
                  className={clsx(
                    'h-9 px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1 border transition',
                    isAnalyticsMode
                      ? 'bg-accent/10 border-accent/40 text-accent'
                      : 'bg-bg dark:bg-[#1C1C1E] border-black/[0.08] dark:border-white/12 text-muted hover:text-ink dark:hover:text-white'
                  )}
                >
                  <span>
                    {isAnalyticsMode
                      ? ANALYTICS_MODES.find((m) => m.value === viewMode)?.label
                      : '分析视图'}
                  </span>
                  <ChevronDownIcon className="w-3.5 h-3.5" />
                </button>

                {analyticsOpen && (
                  <div className="absolute left-0 top-11 z-20 w-40 rounded-[12px] bg-bg dark:bg-[#242426] border border-black/[0.08] dark:border-white/12 shadow-apple-lg p-1.5 space-y-0.5">
                    {ANALYTICS_MODES.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => {
                          setViewMode(m.value);
                          setAnalyticsOpen(false);
                        }}
                        className={clsx(
                          'w-full text-left px-2.5 py-2 rounded-[8px] text-xs transition',
                          viewMode === m.value
                            ? 'bg-accent/12 text-accent font-medium'
                            : 'text-ink dark:text-[#F5F5F7] hover:bg-panel dark:hover:bg-white/[0.08]'
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className={clsx(
                'h-9 px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1.5 border transition',
                advancedOpen || !isDefaultStatus || minScore > 0 || timePreset !== 'all'
                  ? 'bg-accent/10 border-accent/40 text-accent'
                  : 'bg-bg dark:bg-[#1C1C1E] border-black/[0.08] dark:border-white/12 text-muted hover:text-ink dark:hover:text-white'
              )}
            >
              <FilterIcon className="w-3.5 h-3.5" />
              <span>{advancedOpen ? '收起高级筛选' : '高级筛选'}</span>
            </button>
          </div>

          {/* 1-Click Activity Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {QUICK_TYPE_PILLS.map((pill) => {
              const active = matchesTypePill(pill.types);
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setTypes(active && pill.types.length > 0 ? [] : pill.types)}
                  className={clsx(
                    'shrink-0 h-7 px-3 rounded-full text-xs font-medium transition',
                    active
                      ? 'bg-ink dark:bg-[#F5F5F7] text-bg dark:text-black'
                      : 'bg-panel dark:bg-white/[0.07] text-muted hover:text-ink dark:hover:text-white'
                  )}
                >
                  {pill.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={toggleOnlyNew}
              className={clsx(
                'shrink-0 h-7 px-3 rounded-full text-xs font-medium transition',
                onlyNew
                  ? 'bg-accent text-white'
                  : 'bg-accent/10 text-accent hover:bg-accent/15'
              )}
            >
              近3天新增（{kpi.newCount}）
            </button>
          </div>
        </div>

        {/* Collapsible Full Advanced FilterBar (only shown when user opens it) */}
        {advancedOpen && <FilterBar banks={banks} totalMatched={sortedActivities.length} />}

        {/* Contextual Bridge: when searching/filtering on Official, alert if Community also has relevant tips */}
        {(search.trim() || selectedBanks.length > 0) && matchedCommunity.length > 0 && (
          <div className="rounded-[12px] bg-[#FFFBF2] dark:bg-[#231D12] border border-[#B36B00]/20 dark:border-[#FFB340]/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#7A4B00] dark:text-[#FFD28A]">
              飞客 / 值得买等社区参考中另有 <strong className="num">{matchedCommunity.length}</strong> 条匹配线索（与官方活动分开展示）
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setChannel('split')}
                className="text-xs font-medium text-[#9E5E00] dark:text-[#FFB340] hover:underline"
              >
                分栏同看
              </button>
              <span className="text-faint">·</span>
              <button
                type="button"
                onClick={() => setChannel('community')}
                className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-0.5"
              >
                <span>去社区参考</span>
                <ArrowRightIcon className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* Active Official View Content */}
        <div>
          {viewMode === 'list' && (
            <QuickBrowseList
              activities={sortedActivities}
              banks={banks}
              excludedNingboCount={excludedNingboCount}
            />
          )}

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
      </div>
    );
  };

  return (
    <main className="max-w-[1360px] mx-auto safe-px sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5">
      {fromCache && (
        <div className="rounded-[12px] bg-warn/15 text-[#9E5E00] dark:text-[#FFB340] px-4 py-2.5 text-xs">
          当前处于离线缓存模式，展示最近一次成功加载的本地数据快照。
        </div>
      )}

      {/* Unified Search & Source Channel Hub */}
      <section
        aria-label="统一搜索与来源切换"
        className="rounded-[20px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.07] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-4 sm:p-5 space-y-3.5"
      >
        {/* Row 1: Prominent Unified Search Bar */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <SearchIcon className="w-4 h-4 text-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="搜银行、活动、卡种或玩法（同时检索官方活动与飞客/值得买参考，如：招行、境外返现、百夫长）"
              aria-label="统一搜索官方活动与社区参考"
              className="w-full h-11 pl-10 pr-9 rounded-[12px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-transparent focus:border-accent/50 focus:bg-bg dark:focus:bg-[#242426] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition"
            />
            {inputVal && (
              <button
                type="button"
                onClick={() => {
                  setInputVal('');
                  setSearch('');
                }}
                aria-label="清空搜索"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-faint hover:text-ink dark:hover:text-white rounded"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            )}
          </div>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={() => {
                setInputVal('');
                resetFilters();
              }}
              className="h-11 px-3 rounded-[12px] bg-panel dark:bg-white/[0.08] text-xs font-medium text-muted hover:text-ink dark:hover:text-white inline-flex items-center gap-1 shrink-0 transition"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">重置</span>
            </button>
          )}
        </div>

        {/* Row 2: Quick Bank Filter Strip (Shared across Official & Community) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-faint mr-0.5 shrink-0">银行：</span>
          <button
            type="button"
            onClick={() => setBanks([])}
            className={clsx(
              'h-7 px-2.5 rounded-[8px] text-xs font-medium transition',
              selectedBanks.length === 0
                ? 'bg-accent text-white'
                : 'bg-panel dark:bg-white/[0.07] text-muted hover:text-ink dark:hover:text-white'
            )}
          >
            全部
          </button>
          {quickBankList.map((b) => {
            const active = selectedBanks.includes(b.code);
            const held = myBankCodes.has(b.code);
            return (
              <button
                key={b.code}
                type="button"
                onClick={() => toggleBank(b.code)}
                className={clsx(
                  'h-7 px-2.5 rounded-[8px] text-xs font-medium inline-flex items-center gap-1.5 transition',
                  active
                    ? 'bg-accent text-white'
                    : held
                      ? 'bg-accent/10 text-accent hover:bg-accent/15'
                      : 'bg-panel dark:bg-white/[0.07] text-ink dark:text-[#E5E5EA] hover:bg-black/[0.07] dark:hover:bg-white/[0.12]'
                )}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#FFFFFF' : b.color }}
                  aria-hidden="true"
                />
                <span>{b.short_name}</span>
              </button>
            );
          })}

          {/* All 38 Banks Picker Popover */}
          <div ref={bankPickerRef} className="relative">
            <button
              type="button"
              onClick={() => setAllBanksOpen((v) => !v)}
              className="h-7 px-2.5 rounded-[8px] bg-panel dark:bg-white/[0.07] text-xs font-medium text-muted hover:text-ink dark:hover:text-white inline-flex items-center gap-1 transition"
            >
              <span>全部银行/卡组织</span>
              <ChevronDownIcon className="w-3 h-3" />
            </button>

            {allBanksOpen && (
              <div className="absolute left-0 sm:left-auto sm:right-0 top-9 z-30 w-72 rounded-[14px] bg-bg dark:bg-[#242426] border border-black/[0.08] dark:border-white/12 shadow-apple-lg p-3 space-y-2.5">
                <input
                  type="text"
                  value={bankPickerQuery}
                  onChange={(e) => setBankPickerQuery(e.target.value)}
                  placeholder="输入银行名快速定位..."
                  className="w-full h-8 px-2.5 rounded-[8px] bg-panel dark:bg-black/40 text-xs text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-black/[0.06] dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <div className="max-h-56 overflow-y-auto grid grid-cols-2 gap-1 pr-1">
                  {pickerBanks.map((b) => {
                    const checked = selectedBanks.includes(b.code);
                    return (
                      <button
                        key={b.code}
                        type="button"
                        onClick={() => toggleBank(b.code)}
                        className={clsx(
                          'px-2 py-1.5 rounded-[8px] text-xs text-left flex items-center gap-1.5 transition',
                          checked
                            ? 'bg-accent/12 text-accent font-medium'
                            : 'text-ink dark:text-[#F5F5F7] hover:bg-panel dark:hover:bg-white/[0.06]'
                        )}
                      >
                        <span
                          className="w-2 h-2 rounded-[2px] shrink-0"
                          style={{ backgroundColor: b.color }}
                        />
                        <span className="truncate">{b.short_name}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedBanks.length > 0 && (
                  <div className="pt-2 border-t border-black/[0.06] dark:border-white/10 flex items-center justify-between text-xs">
                    <span className="text-muted">已选 {selectedBanks.length} 家</span>
                    <button
                      type="button"
                      onClick={() => setBanks([])}
                      className="text-accent hover:underline"
                    >
                      清空
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {!search.trim() && (
            <div className="hidden xl:flex items-center gap-1.5 ml-auto">
              <span className="text-[11px] text-faint">热搜：</span>
              {HOT_KEYWORDS.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => {
                    setInputVal(kw);
                    setSearch(kw);
                  }}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-panel dark:bg-white/[0.06] text-muted hover:text-accent transition"
                >
                  {kw}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Row 3: Distinct Source Channel Switcher + Compact Status Strip */}
        <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="区分官方活动与社区参考"
            className="grid grid-cols-3 sm:inline-flex items-center gap-1 bg-panel dark:bg-black/40 p-1 rounded-[12px] w-full sm:w-auto"
          >
            {(
              [
                {
                  key: 'official',
                  label: '官方活动',
                  count: sortedActivities.length,
                  badgeActive: 'bg-accent/15 text-accent',
                },
                {
                  key: 'community',
                  label: '社区参考',
                  count: matchedCommunity.length,
                  badgeActive: 'bg-warn/25 text-[#9E5E00] dark:text-[#FFB340]',
                },
                {
                  key: 'split',
                  label: '分栏同看',
                  count: sortedActivities.length + matchedCommunity.length,
                  badgeActive: 'bg-ink/10 dark:bg-white/15 text-ink dark:text-white',
                },
              ] as Array<{
                key: SourceChannel;
                label: string;
                count: number;
                badgeActive: string;
              }>
            ).map((tab) => {
              const active = channel === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setChannel(tab.key)}
                  className={clsx(
                    'min-h-[36px] sm:min-h-[32px] px-2.5 sm:px-3.5 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap',
                    active
                      ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                      : 'text-muted hover:text-ink dark:hover:text-white'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={clsx(
                      'num text-[11px] px-1.5 py-0.5 rounded-full leading-none',
                      active
                        ? tab.badgeActive
                        : 'bg-black/[0.06] dark:bg-white/10 text-faint'
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Compact 1-Line Live Status Strip (replaces 6 giant KPI cards) */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint num">
            <span>
              进行中 <strong className="text-ink dark:text-[#F5F5F7]">{kpi.activeCount}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setChannel('official');
                toggleOnlyNew();
              }}
              className={clsx(
                'hover:text-accent transition',
                onlyNew && 'text-accent font-semibold'
              )}
            >
              近3天新增 <strong className="text-accent">{kpi.newCount}</strong>
            </button>
            <button
              type="button"
              onClick={() => {
                setChannel('official');
                setStatuses(isOnlyEndingSoon ? DEFAULT_STATUSES : ['ending_soon']);
              }}
              className={clsx(
                'hover:text-[#B36B00] transition',
                isOnlyEndingSoon && 'text-[#B36B00] font-semibold'
              )}
            >
              7天到期 <strong>{kpi.endingSoonCount}</strong>
            </button>
            <span>覆盖 {kpi.coveredBanks} 家银行</span>
            <button
              type="button"
              onClick={onOpenHealth}
              className="hover:text-accent transition underline-offset-2 hover:underline"
            >
              已下线 {manifest?.offline_activities_count ?? 0} · 同步{' '}
              {(manifest?.daily_sync?.last_run_at ?? manifest?.generated_at ?? '').slice(5, 10) || '—'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Area by Selected Source Channel */}
      <div className="pb-16 space-y-8">
        {channel === 'official' && renderOfficialSection(false)}

        {channel === 'community' && (
          <div className="space-y-4">
            {(search.trim() || selectedBanks.length > 0) && sortedActivities.length > 0 && (
              <div className="rounded-[12px] bg-accent/8 border border-accent/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-ink dark:text-[#F5F5F7]">
                  银行官方活动中另有 <strong className="num text-accent">{sortedActivities.length}</strong> 条匹配活动
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setChannel('split')}
                    className="text-xs font-medium text-muted hover:text-ink dark:hover:text-white"
                  >
                    分栏同看
                  </button>
                  <span className="text-faint">·</span>
                  <button
                    type="button"
                    onClick={() => setChannel('official')}
                    className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>切到官方活动</span>
                    <ArrowRightIcon className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
            <CommunityView communityActivities={communityActivities} banks={banks} />
          </div>
        )}

        {channel === 'split' && (
          <div className="space-y-7">
            {renderOfficialSection(true)}

            {/* Clear Separation Divider between Official and Community */}
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-dashed border-black/15 dark:border-white/20" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-bg dark:bg-black px-3 text-[11px] font-medium text-[#9E5E00] dark:text-[#FFB340]">
                  以下为非官网渠道 · 社区情报参考（与上方官方活动独立区分）
                </span>
              </div>
            </div>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-warn" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-ink dark:text-[#F5F5F7]">
                    社区情报参考
                  </h2>
                  <span className="num text-xs px-2 py-0.5 rounded-full bg-warn/20 text-[#9E5E00] dark:text-[#FFB340] font-semibold">
                    {matchedCommunity.length}
                  </span>
                  <span className="text-xs text-faint hidden sm:inline">
                    飞客茶馆 / 什么值得买 / 我爱卡 / 卡友实测
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setChannel('community')}
                  className="text-xs font-medium text-accent hover:underline inline-flex items-center gap-1"
                >
                  <span>进入完整社区参考</span>
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </button>
              </div>

              <CommunityView
                communityActivities={communityActivities}
                banks={banks}
                compactMode
              />
            </section>
          </div>
        )}
      </div>

      {channel !== 'community' && <CompareBar allActivities={activities} banks={banks} />}
    </main>
  );
};
