import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { useFilters } from '../../hooks/useFilters';
import { useMyCards } from '../../hooks/useMyCards';
import { ThemeMode } from '../../hooks/useTheme';
import { REGION_VIEW_LABELS, RegionView } from '../../types/activity';
import { CheckIcon, CloseIcon, CreditCardIcon, HealthIcon, MoonIcon, SearchIcon, ShareIcon, SunIcon } from '../Icons';

interface HeaderProps {
  route: 'dashboard' | 'health';
  onNavigate: (route: 'dashboard' | 'health') => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const REGION_OPTIONS: Array<{ value: RegionView; label: string; shortLabel: string }> = [
  { value: 'national', label: '全国', shortLabel: '全国' },
  { value: 'zj_excl_nb', label: '浙江 · 不含宁波', shortLabel: '浙江(不含宁波)' },
  { value: 'zj_all', label: '浙江全省', shortLabel: '浙江全省' },
];

export const Header: React.FC<HeaderProps> = ({ route, onNavigate, theme, onToggleTheme }) => {
  const view = useFilters((s) => s.view);
  const setView = useFilters((s) => s.setView);
  const search = useFilters((s) => s.search);
  const setSearch = useFilters((s) => s.setSearch);
  const myCardsCount = useMyCards((s) => s.cards.length);
  const setWalletOpen = useMyCards((s) => s.setWalletOpen);

  const [inputVal, setInputVal] = useState(search);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setInputVal(search);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (inputVal !== search) {
        setSearch(inputVal);
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [inputVal, search, setSearch]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = window.location.href;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <header className="sticky top-0 z-30 safe-pt bg-bg/95 dark:bg-black/95 border-b border-black/[0.06] dark:border-white/10">
      <div className="max-w-[1360px] mx-auto safe-px sm:px-6">
        <div className="min-h-[56px] py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          {/* Brand + Active Scope Pill */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2 text-left rounded-[10px] min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="w-2.5 h-2.5 rounded-[3px] bg-accent shrink-0" aria-hidden="true" />
              <span className="text-[15px] font-semibold tracking-tight text-ink dark:text-[#F5F5F7] whitespace-nowrap">
                信用卡活动看板
              </span>
            </button>
            <span className="hidden xl:inline-flex items-center rounded-full bg-panel dark:bg-[#1C1C1E] px-2.5 py-0.5 text-[11px] font-medium text-muted dark:text-[#A1A1A6] border border-black/[0.05] dark:border-white/10">
              当前口径：{REGION_VIEW_LABELS[view]}
            </span>
          </div>

          {/* Center Segmented Control */}
          {route === 'dashboard' && (
            <div
              role="radiogroup"
              aria-label="地区统计口径"
              className="inline-flex items-center bg-panel dark:bg-[#1C1C1E] p-1 rounded-[10px] border border-black/[0.05] dark:border-white/10 order-3 lg:order-2 w-full sm:w-auto justify-between sm:justify-start"
            >
              {REGION_OPTIONS.map((opt) => {
                const active = view === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setView(opt.value)}
                    className={clsx(
                      'flex-1 sm:flex-none min-h-[36px] sm:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-[8px] text-xs font-medium transition duration-200 ease-apple whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      active
                        ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                        : 'text-muted dark:text-[#A1A1A6] hover:text-ink dark:hover:text-[#F5F5F7]'
                    )}
                  >
                    <span className="hidden sm:inline">{opt.label}</span>
                    <span className="sm:hidden">{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Right Action Icons (compact on iPhone) */}
          <div className="flex items-center gap-1.5 sm:gap-2 order-2 lg:order-3">
            {route === 'dashboard' && (
              <div className="relative hidden sm:block sm:w-[210px] lg:w-[220px]">
                <SearchIcon className="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder="搜活动、银行、卡种"
                  aria-label="搜索活动、银行或卡种"
                  className="w-full h-9 pl-9 pr-7 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-[13px] text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-transparent focus:border-accent/40 focus:bg-bg dark:focus:bg-[#242426] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition"
                />
                {inputVal && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputVal('');
                      setSearch('');
                    }}
                    aria-label="清空搜索"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-faint hover:text-ink dark:hover:text-white rounded"
                  >
                    <CloseIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setWalletOpen(true)}
              title="管理我的银行卡清单"
              aria-label="管理我的银行卡清单"
              className="h-10 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-[10px] bg-accent/10 text-accent text-xs font-medium hover:bg-accent/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <CreditCardIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">我的卡包</span>
              {myCardsCount > 0 && (
                <span className="num px-1.5 py-0.5 rounded-full bg-accent text-white text-[10px] leading-none">
                  {myCardsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              title="复制带筛选参数的分享链接"
              aria-label="复制分享链接"
              className="h-10 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-xs font-medium text-ink dark:text-[#F5F5F7] hover:bg-black/[0.06] dark:hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {copied ? (
                <>
                  <CheckIcon className="w-3.5 h-3.5 text-ok" />
                  <span className="hidden sm:inline text-ok">已复制</span>
                </>
              ) : (
                <>
                  <ShareIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-muted" />
                  <span className="hidden sm:inline">分享链接</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate(route === 'health' ? 'dashboard' : 'health')}
              aria-label={route === 'health' ? '返回活动看板' : '查看数据健康页'}
              className={clsx(
                'h-10 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-[10px] text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                route === 'health'
                  ? 'bg-accent text-white'
                  : 'bg-panel dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] hover:bg-black/[0.06] dark:hover:bg-white/10'
              )}
            >
              <HealthIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden md:inline">{route === 'health' ? '返回看板' : '数据健康'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
              title={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
              className="h-10 w-10 sm:h-9 sm:w-9 inline-flex items-center justify-center rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-muted hover:text-ink dark:hover:text-[#F5F5F7] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {theme === 'dark' ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
            </button>
          </div>

          {/* Dedicated Full-Width Search Input on Compact iPhone (< 640px) — 16px prevents iOS Safari zoom */}
          {route === 'dashboard' && (
            <div className="relative sm:hidden w-full order-4">
              <SearchIcon className="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder="搜活动、银行、卡种（支持拼音首字母）"
                aria-label="搜索活动、银行或卡种"
                className="w-full h-10 pl-9 pr-8 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-transparent focus:border-accent/40 focus:bg-bg dark:focus:bg-[#242426] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition"
              />
              {inputVal && (
                <button
                  type="button"
                  onClick={() => {
                    setInputVal('');
                    setSearch('');
                  }}
                  aria-label="清空搜索"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-faint hover:text-ink dark:hover:text-white rounded"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
