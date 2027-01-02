import React, { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { DEFAULT_STATUSES, useFilters } from '../hooks/useFilters';
import {
  ACTIVITY_GROUPS,
  ACTIVITY_TYPE_LABELS,
  ActivityStatus,
  ActivityType,
  Bank,
  STATUS_LABELS,
  TimePreset,
  ViewMode,
} from '../types/activity';
import { CheckIcon, ChevronDownIcon, CloseIcon, FilterIcon, ResetIcon } from './Icons';

interface FilterBarProps {
  banks: Bank[];
  totalMatched: number;
}

const TIME_PRESETS: Array<{ value: TimePreset; label: string }> = [
  { value: 'all', label: '不限时间' },
  { value: 'today', label: '本日' },
  { value: 'week', label: '本周' },
  { value: 'month', label: '本月' },
  { value: 'quarter', label: '本季' },
  { value: 'custom', label: '自定义区间' },
];

const VIEW_MODES: Array<{ value: ViewMode; label: string }> = [
  { value: 'banks', label: '银行汇总' },
  { value: 'my_cards', label: '适合我的' },
  { value: 'list', label: '全部列表' },
  { value: 'matrix', label: '矩阵' },
  { value: 'charts', label: '图表' },
  { value: 'timeline', label: '时间轴' },
];

const ALL_STATUSES: ActivityStatus[] = ['active', 'ending_soon', 'upcoming', 'ended'];

type OpenDropdown = 'bank' | 'type' | 'status' | 'time' | 'score' | null;

export const FilterBar: React.FC<FilterBarProps> = ({ banks, totalMatched }) => {
  const selectedBanks = useFilters((s) => s.banks);
  const setBanks = useFilters((s) => s.setBanks);
  const toggleBank = useFilters((s) => s.toggleBank);

  const selectedTypes = useFilters((s) => s.types);
  const setTypes = useFilters((s) => s.setTypes);
  const toggleType = useFilters((s) => s.toggleType);

  const selectedStatuses = useFilters((s) => s.statuses);
  const toggleStatus = useFilters((s) => s.toggleStatus);
  const setStatuses = useFilters((s) => s.setStatuses);

  const timePreset = useFilters((s) => s.timePreset);
  const dateFrom = useFilters((s) => s.dateFrom);
  const dateTo = useFilters((s) => s.dateTo);
  const setTimePreset = useFilters((s) => s.setTimePreset);
  const setDateRange = useFilters((s) => s.setDateRange);

  const minScore = useFilters((s) => s.minScore);
  const setMinScore = useFilters((s) => s.setMinScore);

  const viewMode = useFilters((s) => s.viewMode);
  const setViewMode = useFilters((s) => s.setViewMode);
  const search = useFilters((s) => s.search);
  const setSearch = useFilters((s) => s.setSearch);
  const onlyNew = useFilters((s) => s.onlyNew);
  const toggleOnlyNew = useFilters((s) => s.toggleOnlyNew);
  const setOnlyNew = useFilters((s) => s.setOnlyNew);
  const resetFilters = useFilters((s) => s.resetFilters);

  const [openMenu, setOpenMenu] = useState<OpenDropdown>(null);
  const [bankQuery, setBankQuery] = useState('');
  const [collapsedTiers, setCollapsedTiers] = useState<Record<string, boolean>>({});
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileSheetOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const groupedBanks = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    const tiers: Array<{ tier: 'NETWORK' | 'T1' | 'T2' | 'T3'; title: string; items: Bank[] }> = [
      { tier: 'NETWORK', title: '卡组织（跨行通用权益）', items: [] },
      { tier: 'T1', title: 'T1 核心（全国性银行）', items: [] },
      { tier: 'T2', title: 'T2 重点（浙江法人行）', items: [] },
      { tier: 'T3', title: 'T3 长尾（城商/外资/宁波）', items: [] },
    ];
    for (const b of banks) {
      if (!b.active) continue;
      if (q && !b.name.toLowerCase().includes(q) && !b.short_name.toLowerCase().includes(q) && !b.code.toLowerCase().includes(q)) {
        continue;
      }
      const group = tiers.find((t) => t.tier === b.tier);
      if (group) group.items.push(b);
    }
    return tiers;
  }, [banks, bankQuery]);

  const selectAllTier = (tier: 'T1' | 'T2') => {
    const tierCodes = banks.filter((b) => b.tier === tier && b.active).map((b) => b.code);
    const allSelected = tierCodes.every((c) => selectedBanks.includes(c));
    if (allSelected) {
      setBanks(selectedBanks.filter((c) => !tierCodes.includes(c)));
    } else {
      const merged = Array.from(new Set([...selectedBanks, ...tierCodes]));
      setBanks(merged);
    }
  };

  const toggleGroupTypes = (groupTypes: ActivityType[]) => {
    const allSelected = groupTypes.every((t) => selectedTypes.includes(t));
    if (allSelected) {
      setTypes(selectedTypes.filter((t) => !groupTypes.includes(t)));
    } else {
      setTypes(Array.from(new Set([...selectedTypes, ...groupTypes])));
    }
  };

  const isDefaultStatus =
    selectedStatuses.length === DEFAULT_STATUSES.length &&
    DEFAULT_STATUSES.every((s) => selectedStatuses.includes(s));

  const activeFilterCount =
    (selectedBanks.length > 0 ? 1 : 0) +
    (selectedTypes.length > 0 ? 1 : 0) +
    (!isDefaultStatus ? 1 : 0) +
    (timePreset !== 'all' ? 1 : 0) +
    (minScore > 0 ? 1 : 0) +
    (onlyNew ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const btnClass = (active: boolean) =>
    clsx(
      'h-9 px-3 rounded-[10px] text-[13px] font-medium inline-flex items-center gap-1.5 border transition duration-200 ease-apple whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
      active
        ? 'bg-accent/10 border-accent/40 text-accent'
        : 'bg-bg dark:bg-[#1C1C1E] border-black/[0.08] dark:border-white/12 text-ink dark:text-[#F5F5F7] hover:border-black/20 dark:hover:border-white/25'
    );

  const renderBankPanel = () => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <input
          type="text"
          value={bankQuery}
          onChange={(e) => setBankQuery(e.target.value)}
          placeholder="搜索银行名称或代码"
          className="flex-1 h-8 px-2.5 rounded-[8px] bg-panel dark:bg-black/40 text-xs text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-black/[0.06] dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-accent"
        />
        <button
          type="button"
          onClick={() => selectAllTier('T1')}
          className="h-8 px-2.5 rounded-[8px] bg-accent/10 text-accent text-xs font-medium hover:bg-accent/15 whitespace-nowrap"
        >
          全选 T1
        </button>
        <button
          type="button"
          onClick={() => selectAllTier('T2')}
          className="h-8 px-2.5 rounded-[8px] bg-panel dark:bg-white/10 text-ink dark:text-[#F5F5F7] text-xs font-medium hover:opacity-80 whitespace-nowrap"
        >
          全选 T2
        </button>
      </div>
      <div className="max-h-64 overflow-y-auto space-y-2.5 pr-1">
        {groupedBanks.map((group) => {
          if (group.items.length === 0) return null;
          const collapsed = Boolean(collapsedTiers[group.tier]);
          return (
            <div key={group.tier}>
              <button
                type="button"
                onClick={() =>
                  setCollapsedTiers((prev) => ({ ...prev, [group.tier]: !prev[group.tier] }))
                }
                className="w-full flex items-center justify-between text-[11px] font-semibold text-faint py-1 hover:text-ink dark:hover:text-white"
              >
                <span>
                  {group.title} ({group.items.length})
                </span>
                <ChevronDownIcon className={clsx('w-3.5 h-3.5 transition-transform', collapsed && '-rotate-90')} />
              </button>
              {!collapsed && (
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {group.items.map((b) => {
                    const checked = selectedBanks.includes(b.code);
                    return (
                      <button
                        key={b.code}
                        type="button"
                        onClick={() => toggleBank(b.code)}
                        className={clsx(
                          'flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-xs text-left transition',
                          checked
                            ? 'bg-accent/10 text-accent font-medium'
                            : 'hover:bg-panel dark:hover:bg-white/5 text-ink dark:text-[#F5F5F7]'
                        )}
                      >
                        <span
                          className="w-2 h-2 rounded-[2px] shrink-0"
                          style={{ backgroundColor: b.color }}
                        />
                        <span className="truncate flex-1">{b.short_name}</span>
                        {checked && <CheckIcon className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {selectedBanks.length > 0 && (
        <div className="pt-2 border-t border-black/[0.06] dark:border-white/10 flex justify-between items-center text-xs">
          <span className="text-muted">已选 {selectedBanks.length} 家</span>
          <button type="button" onClick={() => setBanks([])} className="text-accent hover:underline">
            清空银行
          </button>
        </div>
      )}
    </div>
  );

  const renderTypePanel = () => (
    <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
      {ACTIVITY_GROUPS.map((group) => {
        const allInGroup = group.types.every((t) => selectedTypes.includes(t));
        return (
          <div key={group.key}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-faint">{group.label}</span>
              <button
                type="button"
                onClick={() => toggleGroupTypes(group.types)}
                className="text-[11px] text-accent hover:underline"
              >
                {allInGroup ? '取消整组' : '全选本组'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {group.types.map((t) => {
                const checked = selectedTypes.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleType(t)}
                    className={clsx(
                      'px-2.5 py-1 rounded-full text-xs border transition',
                      checked
                        ? 'bg-ink text-white border-ink dark:bg-[#F5F5F7] dark:text-black dark:border-[#F5F5F7]'
                        : 'bg-bg dark:bg-[#242426] border-black/[0.08] dark:border-white/10 text-muted dark:text-[#A1A1A6] hover:text-ink dark:hover:text-white'
                    )}
                  >
                    {ACTIVITY_TYPE_LABELS[t]}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderStatusPanel = () => (
    <div className="space-y-1.5">
      {ALL_STATUSES.map((st) => {
        const checked = selectedStatuses.includes(st);
        return (
          <button
            key={st}
            type="button"
            onClick={() => toggleStatus(st)}
            className={clsx(
              'w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-xs transition',
              checked
                ? 'bg-accent/10 text-accent font-medium'
                : 'text-ink dark:text-[#F5F5F7] hover:bg-panel dark:hover:bg-white/5'
            )}
          >
            <span>
              {STATUS_LABELS[st]}
              {st === 'ended' && <span className="text-faint ml-1.5">（默认隐藏）</span>}
            </span>
            {checked && <CheckIcon className="w-3.5 h-3.5" />}
          </button>
        );
      })}
    </div>
  );

  const renderTimePanel = () => (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1.5">
        {TIME_PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setTimePreset(p.value)}
            className={clsx(
              'px-2.5 py-1.5 rounded-[8px] text-xs font-medium transition',
              timePreset === p.value
                ? 'bg-accent text-white'
                : 'bg-panel dark:bg-white/5 text-ink dark:text-[#F5F5F7] hover:opacity-80'
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      {timePreset === 'custom' && (
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-black/[0.06] dark:border-white/10">
          <label className="block">
            <span className="text-[11px] text-faint">开始日期</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateRange(e.target.value, dateTo)}
              className="mt-1 w-full h-8 px-2 rounded-[8px] bg-panel dark:bg-black/40 text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-faint">结束日期</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateRange(dateFrom, e.target.value)}
              className="mt-1 w-full h-8 px-2 rounded-[8px] bg-panel dark:bg-black/40 text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
            />
          </label>
        </div>
      )}
      <p className="text-[11px] text-faint">匹配规则：活动周期与所选区间存在交集即保留。</p>
    </div>
  );

  const renderScorePanel = () => (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted">最低权益分（估算）</span>
        <span className="num font-semibold text-accent">{minScore === 0 ? '不限' : `≥ ${minScore}`}</span>
      </div>
      <input
        type="range"
        min={0}
        max={95}
        step={5}
        value={minScore}
        onChange={(e) => setMinScore(Number(e.target.value))}
        aria-label="最低权益分"
        className="w-full accent-accent cursor-pointer"
      />
      <div className="flex justify-between text-[11px] text-faint num">
        <span>0</span>
        <span>50</span>
        <span>70</span>
        <span>95</span>
      </div>
      <p className="text-[11px] text-faint">
        设为 &gt; 0 时将自动过滤非数值型权益（如贵宾厅/体检）。分值为内部估算。
      </p>
    </div>
  );

  return (
    <div
      ref={barRef}
      className="md:sticky md:top-[60px] z-20 bg-bg/95 dark:bg-black/95 border-y border-black/[0.06] dark:border-white/10 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Desktop Filter Dropdowns */}
        <div className="hidden md:flex flex-wrap items-center gap-2">
          {/* Bank */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'bank' ? null : 'bank')}
              className={btnClass(selectedBanks.length > 0)}
            >
              <span>银行{selectedBanks.length > 0 ? ` (${selectedBanks.length})` : ''}</span>
              <ChevronDownIcon />
            </button>
            {openMenu === 'bank' && (
              <div className="absolute left-0 mt-2 w-[360px] rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 shadow-apple dark:shadow-apple-dark p-4 z-40">
                {renderBankPanel()}
              </div>
            )}
          </div>

          {/* Type */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'type' ? null : 'type')}
              className={btnClass(selectedTypes.length > 0)}
            >
              <span>活动类型{selectedTypes.length > 0 ? ` (${selectedTypes.length})` : ''}</span>
              <ChevronDownIcon />
            </button>
            {openMenu === 'type' && (
              <div className="absolute left-0 mt-2 w-[380px] rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 shadow-apple dark:shadow-apple-dark p-4 z-40">
                {renderTypePanel()}
              </div>
            )}
          </div>

          {/* Status */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'status' ? null : 'status')}
              className={btnClass(!isDefaultStatus)}
            >
              <span>状态{!isDefaultStatus ? ` (${selectedStatuses.length})` : ''}</span>
              <ChevronDownIcon />
            </button>
            {openMenu === 'status' && (
              <div className="absolute left-0 mt-2 w-[220px] rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 shadow-apple dark:shadow-apple-dark p-3 z-40">
                {renderStatusPanel()}
              </div>
            )}
          </div>

          {/* Time */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'time' ? null : 'time')}
              className={btnClass(timePreset !== 'all')}
            >
              <span>
                时间{timePreset !== 'all' ? `：${TIME_PRESETS.find((t) => t.value === timePreset)?.label}` : ''}
              </span>
              <ChevronDownIcon />
            </button>
            {openMenu === 'time' && (
              <div className="absolute left-0 mt-2 w-[290px] rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 shadow-apple dark:shadow-apple-dark p-4 z-40">
                {renderTimePanel()}
              </div>
            )}
          </div>

          {/* Score */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'score' ? null : 'score')}
              className={btnClass(minScore > 0)}
            >
              <span className="num">权益分{minScore > 0 ? ` ≥ ${minScore}` : ''}</span>
              <ChevronDownIcon />
            </button>
            {openMenu === 'score' && (
              <div className="absolute left-0 mt-2 w-[260px] rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 shadow-apple dark:shadow-apple-dark p-4 z-40">
                {renderScorePanel()}
              </div>
            )}
          </div>

          {/* Only New Toggle */}
          <button
            type="button"
            onClick={toggleOnlyNew}
            className={btnClass(onlyNew)}
          >
            <span>仅看新活动</span>
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 px-2.5 inline-flex items-center gap-1 rounded-[10px] text-xs font-medium text-muted hover:text-ink dark:hover:text-[#F5F5F7] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ResetIcon />
              重置
            </button>
          )}
        </div>

        {/* Mobile Filter Trigger + Quick New Toggle */}
        <div className="md:hidden flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="h-10 px-3.5 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-xs font-medium text-ink dark:text-[#F5F5F7] inline-flex items-center gap-1.5 border border-black/[0.06] dark:border-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <FilterIcon className="w-4 h-4" />
            <span>筛选</span>
            {activeFilterCount > 0 && (
              <span className="num px-1.5 py-0.5 rounded-full bg-accent text-white text-[10px]">
                {activeFilterCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={toggleOnlyNew}
            className={clsx(
              'h-10 px-3 rounded-[10px] text-xs font-medium border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              onlyNew
                ? 'bg-accent text-white border-accent'
                : 'bg-panel dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] border-black/[0.06] dark:border-white/10'
            )}
          >
            仅看新活动
          </button>
        </div>

        {/* Right: Result Count + Swipeable View Mode Switcher */}
        <div className="flex items-center gap-3 w-full md:w-auto md:ml-auto overflow-x-auto no-scrollbar">
          <span className="hidden sm:inline text-xs text-faint num shrink-0">共 {totalMatched} 条</span>
          <div
            role="tablist"
            aria-label="视图切换"
            className="inline-flex items-center bg-panel dark:bg-[#1C1C1E] p-1 rounded-[10px] border border-black/[0.05] dark:border-white/10 w-full md:w-auto justify-between md:justify-start"
          >
            {VIEW_MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                role="tab"
                aria-selected={viewMode === m.value}
                onClick={() => setViewMode(m.value)}
                className={clsx(
                  'flex-1 md:flex-none min-h-[36px] md:min-h-[28px] px-2.5 sm:px-3 py-1 rounded-[7px] text-xs font-medium transition duration-200 ease-apple whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  viewMode === m.value
                    ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                    : 'text-muted dark:text-[#A1A1A6] hover:text-ink dark:hover:text-[#F5F5F7]'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {selectedBanks.map((code) => (
            <span
              key={`b-${code}`}
              className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-panel dark:bg-[#1C1C1E] text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10"
            >
              <span>{bankMap.get(code)?.short_name ?? code}</span>
              <button
                type="button"
                onClick={() => toggleBank(code)}
                aria-label={`移除银行 ${code}`}
                className="p-0.5 text-faint hover:text-ink dark:hover:text-white rounded-full"
              >
                <CloseIcon className="w-3 h-3" />
              </button>
            </span>
          ))}

          {selectedTypes.map((type) => (
            <span
              key={`t-${type}`}
              className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-panel dark:bg-[#1C1C1E] text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10"
            >
              <span>{ACTIVITY_TYPE_LABELS[type]}</span>
              <button
                type="button"
                onClick={() => toggleType(type)}
                aria-label={`移除类型 ${ACTIVITY_TYPE_LABELS[type]}`}
                className="p-0.5 text-faint hover:text-ink dark:hover:text-white rounded-full"
              >
                <CloseIcon className="w-3 h-3" />
              </button>
            </span>
          ))}

          {!isDefaultStatus && (
            <span className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-panel dark:bg-[#1C1C1E] text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10">
              <span>状态：{selectedStatuses.map((s) => STATUS_LABELS[s]).join('、')}</span>
              <button
                type="button"
                onClick={() => setStatuses(DEFAULT_STATUSES)}
                aria-label="恢复默认状态"
                className="p-0.5 text-faint hover:text-ink dark:hover:text-white rounded-full"
              >
                <CloseIcon className="w-3 h-3" />
              </button>
            </span>
          )}

          {timePreset !== 'all' && (
            <span className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-panel dark:bg-[#1C1C1E] text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10">
              <span>
                时间：
                {timePreset === 'custom'
                  ? `${dateFrom || '不限'} ~ ${dateTo || '不限'}`
                  : TIME_PRESETS.find((t) => t.value === timePreset)?.label}
              </span>
              <button
                type="button"
                onClick={() => setTimePreset('all')}
                aria-label="清除时间筛选"
                className="p-0.5 text-faint hover:text-ink dark:hover:text-white rounded-full"
              >
                <CloseIcon className="w-3 h-3" />
              </button>
            </span>
          )}

          {minScore > 0 && (
            <span className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-panel dark:bg-[#1C1C1E] text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10 num">
              <span>权益分 ≥ {minScore}</span>
              <button
                type="button"
                onClick={() => setMinScore(0)}
                aria-label="清除权益分筛选"
                className="p-0.5 text-faint hover:text-ink dark:hover:text-white rounded-full"
              >
                <CloseIcon className="w-3 h-3" />
              </button>
            </span>
          )}

          {onlyNew && (
            <span className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-accent/12 text-xs text-accent font-medium">
              <span>仅看近 3 天新上线</span>
              <button
                type="button"
                onClick={() => setOnlyNew(false)}
                aria-label="取消仅看新活动"
                className="p-0.5 hover:opacity-75 rounded-full"
              >
                <CloseIcon className="w-3 h-3" />
              </button>
            </span>
          )}

          {search.trim() && (
            <span className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-panel dark:bg-[#1C1C1E] text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10">
              <span>关键词：{search}</span>
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="清除搜索关键词"
                className="p-0.5 text-faint hover:text-ink dark:hover:text-white rounded-full"
              >
                <CloseIcon className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}

      {/* Mobile Bottom Sheet */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="筛选条件"
            className="relative z-10 max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-[22px] bg-bg dark:bg-[#1C1C1E] p-5 pb-0 space-y-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink dark:text-[#F5F5F7]">筛选条件</h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="关闭筛选"
                className="p-1.5 rounded-full bg-panel dark:bg-white/10 text-muted"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-muted mb-2">发卡银行</h3>
              {renderBankPanel()}
            </div>
            <div>
              <h3 className="text-xs font-semibold text-muted mb-2">活动类型</h3>
              {renderTypePanel()}
            </div>
            <div>
              <h3 className="text-xs font-semibold text-muted mb-2">活动状态</h3>
              {renderStatusPanel()}
            </div>
            <div>
              <h3 className="text-xs font-semibold text-muted mb-2">活动周期</h3>
              {renderTimePanel()}
            </div>
            <div>
              <h3 className="text-xs font-semibold text-muted mb-2">权益力度</h3>
              {renderScorePanel()}
            </div>
            <div className="sticky bottom-0 pt-3 safe-pb bg-bg dark:bg-[#1C1C1E] border-t border-black/[0.06] dark:border-white/10 flex gap-2.5">
              <button
                type="button"
                onClick={resetFilters}
                className="flex-1 h-11 rounded-[12px] bg-panel dark:bg-white/10 text-sm font-medium text-ink dark:text-[#F5F5F7]"
              >
                重置
              </button>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="flex-1 h-11 rounded-[12px] bg-accent text-white text-sm font-medium"
              >
                查看 {totalMatched} 条活动
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
