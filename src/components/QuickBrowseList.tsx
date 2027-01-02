import React, { useMemo, useState } from 'react';
import clsx from 'clsx';
import { useFilters } from '../hooks/useFilters';
import { launchBankApp } from '../lib/appLauncher';
import { formatAreaLabel } from '../lib/scope';
import {
  ACTIVITY_TYPE_LABELS,
  ActivityIndexItem,
  BENEFIT_TYPE_LABELS,
  Bank,
  Benefit,
  SortKey,
} from '../types/activity';

function formatBenefitShort(benefit: Benefit): string {
  if (benefit.cashback_rate != null) return `返现 ${benefit.cashback_rate}%`;
  if (benefit.discount_rate != null) return `${(benefit.discount_rate * 10).toFixed(1).replace(/\.0$/, '')}折`;
  if (benefit.points_multiplier != null) return `${benefit.points_multiplier}倍积分`;
  if (benefit.cap_amount != null) return `封顶 ¥${benefit.cap_amount}`;
  if (benefit.gift_value_est != null) return `礼遇约 ¥${benefit.gift_value_est}`;
  return BENEFIT_TYPE_LABELS[benefit.type] ?? '优惠权益';
}
import { ActivityTable } from './ActivityTable';
import { BankBadge, CardBrandBadge, NewBadge, StatusBadge } from './Badges';
import { CheckIcon, ExternalLinkIcon, SmartphoneIcon } from './Icons';
import { EmptyState } from './States';

interface QuickBrowseListProps {
  activities: ActivityIndexItem[];
  banks: Bank[];
  excludedNingboCount: number;
  maxItems?: number;
  onShowAll?: () => void;
}

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'default', label: '智能推荐' },
  { value: 'score_desc', label: '权益分最高' },
  { value: 'end_asc', label: '即将到期优先' },
  { value: 'updated_desc', label: '最近更新' },
];

export const QuickBrowseList: React.FC<QuickBrowseListProps> = ({
  activities,
  banks,
  excludedNingboCount,
  maxItems,
  onShowAll,
}) => {
  const sort = useFilters((s) => s.sort);
  const setSort = useFilters((s) => s.setSort);
  const openDetail = useFilters((s) => s.openDetail);
  const compareIds = useFilters((s) => s.compareIds);
  const toggleCompare = useFilters((s) => s.toggleCompare);
  const resetFilters = useFilters((s) => s.resetFilters);

  const [displayMode, setDisplayMode] = useState<'cards' | 'table'>('cards');
  const [launchToast, setLaunchToast] = useState<string | null>(null);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const visibleActivities = useMemo(
    () => (maxItems ? activities.slice(0, maxItems) : activities),
    [activities, maxItems]
  );

  if (activities.length === 0) {
    return (
      <EmptyState
        title="暂无匹配的官方银行活动"
        description="可以清空关键词或放宽筛选条件，也可以切到「社区参考」查看飞客/值得买上的隐藏玩法。"
        onReset={resetFilters}
      />
    );
  }

  if (displayMode === 'table' && !maxItems) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted num">
            共 <strong className="text-ink dark:text-[#F5F5F7]">{activities.length}</strong> 条官方活动
          </span>
          <div className="inline-flex items-center bg-panel dark:bg-[#1C1C1E] p-0.5 rounded-[10px] border border-black/[0.06] dark:border-white/10">
            <button
              type="button"
              onClick={() => setDisplayMode('cards')}
              className="h-7 px-2.5 rounded-[8px] text-xs font-medium text-muted hover:text-ink dark:hover:text-white transition"
            >
              卡片视图
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('table')}
              className="h-7 px-2.5 rounded-[8px] text-xs font-medium bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm transition"
            >
              表格 / 导出
            </button>
          </div>
        </div>
        <ActivityTable
          activities={activities}
          banks={banks}
          excludedNingboCount={excludedNingboCount}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-muted flex-wrap">
          <span className="num">
            共 <strong className="text-ink dark:text-[#F5F5F7]">{activities.length}</strong> 条官方活动
          </span>
          {excludedNingboCount > 0 && (
            <span className="text-[11px] text-faint">
              （已按浙江不含宁波口径排除 {excludedNingboCount} 条宁波专属）
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="排序方式"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-8 px-2.5 rounded-[9px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 text-xs text-ink dark:text-[#F5F5F7]"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {!maxItems && (
            <div className="hidden sm:inline-flex items-center bg-panel dark:bg-[#1C1C1E] p-0.5 rounded-[10px] border border-black/[0.06] dark:border-white/10">
              <button
                type="button"
                onClick={() => setDisplayMode('cards')}
                className="h-7 px-2.5 rounded-[8px] text-xs font-medium bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm transition"
              >
                卡片
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('table')}
                className="h-7 px-2.5 rounded-[8px] text-xs font-medium text-muted hover:text-ink dark:hover:text-white transition"
              >
                表格
              </button>
            </div>
          )}
        </div>
      </div>

      {launchToast && (
        <div className="rounded-[12px] bg-accent/12 text-accent px-3.5 py-2 text-xs font-medium">
          {launchToast}
        </div>
      )}

      {/* Scannable 2-Column Activity Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {visibleActivities.map((act) => {
          const bank = bankMap.get(act.issuer_code);
          const compared = compareIds.includes(act.id);
          const score = act.benefit.benefit_score;

          return (
            <article
              key={act.id}
              onClick={() => openDetail(act.id, act.issuer_code)}
              className="group cursor-pointer rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 hover:border-accent/45 shadow-apple dark:shadow-apple-dark p-4 sm:p-5 flex flex-col justify-between gap-3 transition duration-200 ease-apple"
            >
              <div className="space-y-2.5">
                {/* Top Meta Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <BankBadge name={bank?.short_name ?? act.issuer_name} bank={bank} />
                    {act.issuer_tier === 'NETWORK' ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#6E40C9]/12 text-[#6E40C9] dark:text-[#C59BFF]">
                        卡组织
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent/10 text-accent">
                        官方
                      </span>
                    )}
                    <StatusBadge status={act.status} compact />
                    {act.is_new && act.status !== 'ended' && <NewBadge label="新上线" />}
                  </div>

                  {score != null && (
                    <span
                      title="综合权益分（估算值）"
                      className="num text-xs font-semibold px-2 py-0.5 rounded-[8px] bg-panel dark:bg-white/[0.08] text-ink dark:text-[#F5F5F7] shrink-0"
                    >
                      权益 {score}
                    </span>
                  )}
                </div>

                {/* Title & Benefit Highlight */}
                <div>
                  <h3 className="text-[15px] font-semibold text-ink dark:text-[#F5F5F7] group-hover:text-accent transition leading-snug">
                    {act.title}
                  </h3>
                  <p className="mt-1 text-xs text-muted dark:text-[#A1A1A6] line-clamp-2 leading-relaxed">
                    <span className="font-medium text-ink dark:text-[#E5E5EA]">
                      {formatBenefitShort(act.benefit)}
                    </span>
                    {' · '}
                    {act.summary}
                  </p>
                </div>

                {/* Eligible Card Products & Brands */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {act.activity_types.slice(0, 2).map((t) => (
                    <span
                      key={t}
                      className="text-[11px] px-2 py-0.5 rounded-[6px] bg-panel dark:bg-white/[0.07] text-muted"
                    >
                      {ACTIVITY_TYPE_LABELS[t] ?? t}
                    </span>
                  ))}
                  {act.card_brands.slice(0, 3).map((brand) => (
                    <CardBrandBadge key={brand} brand={brand} compact />
                  ))}
                  {act.card_products.slice(0, 2).map((cp) => (
                    <span
                      key={cp}
                      className="text-[11px] px-2 py-0.5 rounded-[6px] border border-black/[0.06] dark:border-white/10 text-ink dark:text-[#E5E5EA] truncate max-w-[180px]"
                    >
                      {cp}
                    </span>
                  ))}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-2.5 border-t border-black/[0.05] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-faint num flex items-center gap-2 flex-wrap">
                  <span>
                    {act.start_date} ~ {act.is_long_term ? '长期' : act.end_date}
                  </span>
                  <span>·</span>
                  <span>{formatAreaLabel(act)}</span>
                </div>

                <div
                  className="flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => toggleCompare(act.id)}
                    className={clsx(
                      'h-7 px-2 rounded-[8px] text-[11px] font-medium inline-flex items-center gap-1 transition',
                      compared
                        ? 'bg-accent text-white'
                        : 'bg-panel dark:bg-white/[0.08] text-muted hover:text-ink dark:hover:text-white'
                    )}
                  >
                    {compared && <CheckIcon className="w-3 h-3" />}
                    <span>{compared ? '已对比' : '对比'}</span>
                  </button>

                  {bank?.app_scheme && (
                    <button
                      type="button"
                      onClick={() => {
                        void launchBankApp(bank.app_scheme!, act.title, (res) => {
                          setLaunchToast(
                            res.copiedKeyword
                              ? `已复制活动关键词，正在唤起 ${bank.app_name ?? bank.short_name}`
                              : `正在唤起 ${bank.app_name ?? bank.short_name}`
                          );
                          window.setTimeout(() => setLaunchToast(null), 3000);
                          if (res.status === 'fallback' && act.primary_source_url) {
                            window.open(act.primary_source_url, '_blank', 'noopener,noreferrer');
                          }
                        });
                      }}
                      className="h-7 px-2.5 rounded-[8px] bg-accent/10 text-accent text-[11px] font-medium inline-flex items-center gap-1 hover:bg-accent/15 transition"
                    >
                      <SmartphoneIcon className="w-3 h-3" />
                      <span>去 App</span>
                    </button>
                  )}

                  <a
                    href={act.primary_source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="打开银行官方来源页面"
                    className="h-7 w-7 rounded-[8px] bg-panel dark:bg-white/[0.08] text-muted hover:text-accent inline-flex items-center justify-center transition"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {maxItems && activities.length > maxItems && onShowAll && (
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onShowAll}
            className="h-9 px-4 rounded-[10px] bg-panel dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 text-xs font-medium text-accent hover:opacity-85 transition"
          >
            查看全部 {activities.length} 条官方活动 →
          </button>
        </div>
      )}
    </div>
  );
};
