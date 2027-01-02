import React, { useMemo, useState } from 'react';
import clsx from 'clsx';
import { useFilters } from '../hooks/useFilters';
import { launchBankApp } from '../lib/appLauncher';
import {
  ACTIVITY_TYPE_LABELS,
  ActivityIndexItem,
  Bank,
  CommunityActivity,
  IssuerTier,
} from '../types/activity';
import { ActivityTable } from './ActivityTable';
import { BankBadge, NewBadge } from './Badges';
import { ArrowLeftIcon, ArrowRightIcon, ExternalLinkIcon, InfoIcon, SmartphoneIcon } from './Icons';
import { EmptyState } from './States';

interface BankSummaryViewProps {
  activities: ActivityIndexItem[];
  communityActivities?: CommunityActivity[];
  banks: Bank[];
  excludedNingboCount: number;
}

type BankSort = 'count' | 'new' | 'score';

interface BankSummaryItem {
  bank: Bank;
  activities: ActivityIndexItem[];
  activeCount: number;
  newCount: number;
  endingSoonCount: number;
  avgScore: number | null;
  topTypes: string[];
  featuredTitle: string;
  latestUpdated: string;
}

const TIER_META: Array<{ tier: IssuerTier; title: string; subtitle: string }> = [
  { tier: 'NETWORK', title: '卡组织官方权益（跨行通用）', subtitle: '美国运通 / 中国银联 / Visa / 万事达卡 / JCB（对应卡组织持卡人均可享）' },
  { tier: 'T1', title: 'T1 核心 · 全国性银行', subtitle: '6 大国有行 + 12 家全国性股份行' },
  { tier: 'T2', title: 'T2 重点 · 浙江省法人银行（不含宁波）', subtitle: '省农信体系及 10 地市法人城商/农商行' },
  { tier: 'T3', title: 'T3 长尾 · 城商 / 宁波法人 / 外资行', subtitle: '北京、上海、江苏、宁波及在华外资行' },
];

export const BankSummaryView: React.FC<BankSummaryViewProps> = ({
  activities,
  communityActivities = [],
  banks,
  excludedNingboCount,
}) => {
  const view = useFilters((s) => s.view);
  const selectedBankCode = useFilters((s) => s.selectedBankCode);
  const openBankDetail = useFilters((s) => s.openBankDetail);
  const closeBankDetail = useFilters((s) => s.closeBankDetail);
  const openCommunity = useFilters((s) => s.openCommunity);
  const resetFilters = useFilters((s) => s.resetFilters);

  const [tierFilter, setTierFilter] = useState<'ALL' | 'NETWORK' | 'T1' | 'T2' | 'T3'>('ALL');
  const [bankSort, setBankSort] = useState<BankSort>('new');

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const summaries = useMemo<BankSummaryItem[]>(() => {
    const grouped = new Map<string, ActivityIndexItem[]>();
    for (const act of activities) {
      const arr = grouped.get(act.issuer_code) ?? [];
      arr.push(act);
      grouped.set(act.issuer_code, arr);
    }

    const result: BankSummaryItem[] = [];
    for (const [code, list] of grouped.entries()) {
      const bank = bankMap.get(code);
      if (!bank) continue;
      const nonEnded = list.filter((a) => a.status !== 'ended');
      const newList = list.filter((a) => a.is_new && a.status !== 'ended');
      const endingList = list.filter((a) => a.status === 'ending_soon');

      const scores = list
        .map((a) => a.benefit.benefit_score)
        .filter((s): s is number => s != null);
      const avgScore =
        scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

      const typeCounts = new Map<string, number>();
      for (const a of list) {
        const primary = ACTIVITY_TYPE_LABELS[a.activity_types[0]] ?? a.activity_types[0];
        typeCounts.set(primary, (typeCounts.get(primary) ?? 0) + 1);
      }
      const topTypes = Array.from(typeCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([label]) => label);

      const featured = newList[0] ?? list[0];
      const latestUpdated = list.reduce(
        (max, cur) => (cur.updated_at > max ? cur.updated_at : max),
        list[0]?.updated_at ?? ''
      );

      result.push({
        bank,
        activities: list,
        activeCount: nonEnded.length,
        newCount: newList.length,
        endingSoonCount: endingList.length,
        avgScore,
        topTypes,
        featuredTitle: featured?.title ?? '',
        latestUpdated,
      });
    }

    result.sort((a, b) => {
      if (bankSort === 'new') {
        return b.newCount - a.newCount || b.activities.length - a.activities.length || (b.avgScore ?? 0) - (a.avgScore ?? 0);
      }
      if (bankSort === 'score') {
        return (b.avgScore ?? -1) - (a.avgScore ?? -1) || b.activities.length - a.activities.length;
      }
      return b.activities.length - a.activities.length || b.newCount - a.newCount;
    });

    return result;
  }, [activities, bankMap, bankSort]);

  // ===== Bank Detail Drill-down Mode =====
  if (selectedBankCode) {
    const bank = bankMap.get(selectedBankCode);
    const bankActs = activities.filter((a) => a.issuer_code === selectedBankCode);
    const newCount = bankActs.filter((a) => a.is_new && a.status !== 'ended').length;
    const endingCount = bankActs.filter((a) => a.status === 'ending_soon').length;
    const scores = bankActs
      .map((a) => a.benefit.benefit_score)
      .filter((s): s is number => s != null);
    const avgScore =
      scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

    return (
      <div className="space-y-5">
        {/* Bank Detail Header Card */}
        <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/10">
            <button
              type="button"
              onClick={closeBankDetail}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] bg-panel dark:bg-white/10 text-xs font-medium text-ink dark:text-[#F5F5F7] hover:opacity-85 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span>返回银行汇总</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {bank?.app_scheme && (
                <button
                  type="button"
                  onClick={() => {
                    void launchBankApp(bank.app_scheme!, bank.short_name, (res) => {
                      if (res.status === 'fallback' && bank.official_url) {
                        window.open(bank.official_url, '_blank', 'noopener,noreferrer');
                      }
                    });
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[34px] px-3 rounded-[10px] bg-accent text-white text-xs font-medium hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <SmartphoneIcon className="w-3.5 h-3.5" />
                  <span>唤起 {bank.app_name ?? '官方 App'}</span>
                </button>
              )}
              {bank?.official_url && (
                <a
                  href={bank.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[34px] px-3 rounded-[10px] bg-accent/10 text-accent text-xs font-medium hover:bg-accent/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>银行官网</span>
                  <ExternalLinkIcon className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span
                  className="w-3 h-3 rounded-[4px] shrink-0"
                  style={{ backgroundColor: bank?.color ?? '#0071E3' }}
                  aria-hidden="true"
                />
                <h2 className="text-xl font-semibold text-ink dark:text-[#F5F5F7]">
                  {bank?.name ?? selectedBankCode}
                </h2>
                {bank && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-panel dark:bg-white/10 text-muted">
                    {bank.tier} · {bank.group}
                  </span>
                )}
                {newCount > 0 && <NewBadge label={`近期新上线 ${newCount} 条`} />}
              </div>
              <p className="mt-1.5 text-xs text-muted dark:text-[#A1A1A6]">
                {bank?.app_name ? `官方参与客户端：${bank.app_name} · ` : ''}
                以下为当前地区口径及筛选条件下的全部活动清单，点击任意活动查看规则与官方来源。
              </p>
            </div>

            <div className="grid grid-cols-4 gap-3 sm:gap-5">
              <div>
                <div className="text-[11px] text-faint">当前活动</div>
                <div className="num text-xl font-semibold text-ink dark:text-[#F5F5F7] mt-0.5">
                  {bankActs.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-faint">近期新增</div>
                <div className="num text-xl font-semibold text-accent mt-0.5">{newCount}</div>
              </div>
              <div>
                <div className="text-[11px] text-faint">7天到期</div>
                <div className="num text-xl font-semibold text-[#B36B00] dark:text-[#FFB340] mt-0.5">
                  {endingCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-faint">权益均分(估)</div>
                <div className="num text-xl font-semibold text-ink dark:text-[#F5F5F7] mt-0.5">
                  {avgScore ?? '—'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full Interactive Activity Table for this Bank */}
        {bankActs.length === 0 ? (
          <EmptyState
            title={`当前口径与筛选下，${bank?.short_name ?? selectedBankCode} 暂无匹配活动`}
            description="该银行活动可能属于宁波专属或已被当前筛选条件过滤，您可以放宽筛选或返回银行汇总查看其他银行。"
            onReset={() => {
              resetFilters();
              closeBankDetail();
            }}
          />
        ) : (
          <ActivityTable
            activities={bankActs}
            banks={banks}
            excludedNingboCount={0}
          />
        )}

        {/* Separated cross-link to Community Reference for this Bank */}
        {(() => {
          const bankCommCount = communityActivities.filter(
            (c) => c.issuer_code === selectedBankCode && c.status !== 'ended'
          ).length;
          if (bankCommCount === 0) return null;
          return (
            <div className="rounded-[16px] bg-panel/80 dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-muted dark:text-[#A1A1A6]">
                <span className="inline-flex items-center rounded-full bg-warn/18 text-[#9E5E00] dark:text-[#FFB340] px-2 py-0.5 text-[11px] font-medium shrink-0">
                  社区参考
                </span>
                <span>
                  飞客 / 值得买等社区另有 <strong className="num text-ink dark:text-[#F5F5F7]">{bankCommCount}</strong> 条与「{bank?.short_name ?? selectedBankCode}」相关的隐藏玩法或卡友实测（与官方活动分开展示）
                </span>
              </div>
              <button
                type="button"
                onClick={() => openCommunity(selectedBankCode)}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-[10px] bg-bg dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/12 text-xs font-medium text-accent hover:opacity-85 transition"
              >
                <span>查看该行社区参考</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}
      </div>
    );
  }

  // ===== Bank Summary Grid Mode =====
  if (summaries.length === 0) {
    return <EmptyState onReset={resetFilters} />;
  }

  const visibleTiers = TIER_META.filter(
    (tm) =>
      (tierFilter === 'ALL' || tierFilter === tm.tier) &&
      summaries.some((s) => s.bank.tier === tm.tier)
  );

  return (
    <div className="space-y-6">
      {/* Ningbo Exclusion Notice Banner */}
      {view === 'zj_excl_nb' && excludedNingboCount > 0 && (
        <div
          role="status"
          className="rounded-[12px] bg-panel dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 px-4 py-2.5 flex items-center gap-2.5 text-xs text-muted dark:text-[#A1A1A6]"
        >
          <InfoIcon className="w-4 h-4 text-accent shrink-0" />
          <span>
            已按口径排除宁波地区活动 <strong className="text-ink dark:text-[#F5F5F7] num">{excludedNingboCount}</strong>{' '}
            条（含宁波本地专属活动）；点击任意银行卡片可进入查看该行完整活动清单。
          </span>
        </div>
      )}

      {/* Bank Summary Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'ALL', label: `全部机构 (${summaries.length})` },
              {
                key: 'NETWORK',
                label: `卡组织 (${summaries.filter((s) => s.bank.tier === 'NETWORK').length})`,
              },
              {
                key: 'T1',
                label: `T1 全国性 (${summaries.filter((s) => s.bank.tier === 'T1').length})`,
              },
              {
                key: 'T2',
                label: `T2 浙江法人 (${summaries.filter((s) => s.bank.tier === 'T2').length})`,
              },
              {
                key: 'T3',
                label: `T3 城商/外资 (${summaries.filter((s) => s.bank.tier === 'T3').length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTierFilter(item.key)}
              className={clsx(
                'px-3 py-1.5 rounded-full text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent num',
                tierFilter === item.key
                  ? 'bg-ink text-white dark:bg-[#F5F5F7] dark:text-black'
                  : 'bg-panel dark:bg-[#1C1C1E] text-muted hover:text-ink dark:hover:text-[#F5F5F7]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-faint">排序</span>
          <div className="inline-flex bg-panel dark:bg-[#1C1C1E] p-0.5 rounded-[10px] border border-black/[0.05] dark:border-white/10">
            {(
              [
                { key: 'new', label: '新活动优先' },
                { key: 'count', label: '活动数优先' },
                { key: 'score', label: '权益均分优先' },
              ] as const
            ).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setBankSort(s.key)}
                className={clsx(
                  'px-2.5 py-1 rounded-[8px] font-medium transition',
                  bankSort === s.key
                    ? 'bg-bg dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] shadow-sm'
                    : 'text-muted hover:text-ink dark:hover:text-white'
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grouped Bank Cards */}
      {visibleTiers.map((tm) => {
        const tierCards = summaries.filter((s) => s.bank.tier === tm.tier);
        return (
          <section key={tm.tier} className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">{tm.title}</h2>
                <p className="text-xs text-faint mt-0.5">{tm.subtitle}</p>
              </div>
              <span className="text-xs text-faint num">{tierCards.length} 家银行</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 duo-grid">
              {tierCards.map((item) => (
                <button
                  key={item.bank.code}
                  type="button"
                  onClick={() => openBankDetail(item.bank.code)}
                  className={clsx(
                    'group text-left rounded-[18px] p-4 border transition duration-200 ease-apple flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    'bg-bg dark:bg-[#1C1C1E] shadow-apple dark:shadow-apple-dark',
                    item.newCount > 0
                      ? 'border-accent/35 hover:border-accent'
                      : 'border-black/[0.06] dark:border-white/10 hover:border-black/20 dark:hover:border-white/25'
                  )}
                >
                  <div>
                    {/* Bank Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <BankBadge name={item.bank.name} bank={item.bank} />
                        <div className="mt-1 text-[11px] text-faint truncate">
                          {item.bank.group}
                          {item.bank.app_name ? ` · ${item.bank.app_name}` : ''}
                        </div>
                      </div>
                      {item.newCount > 0 ? (
                        <NewBadge label={`新 +${item.newCount}`} />
                      ) : (
                        <ArrowRightIcon className="w-4 h-4 text-faint group-hover:text-ink dark:group-hover:text-white transition-transform group-hover:translate-x-0.5 shrink-0 mt-0.5" />
                      )}
                    </div>

                    {/* Bank Stats */}
                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-[12px] bg-panel/70 dark:bg-white/[0.04] px-3 py-2">
                      <div>
                        <div className="text-[10px] text-faint">活动数</div>
                        <div className="num text-base font-semibold text-ink dark:text-[#F5F5F7]">
                          {item.activities.length}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-faint">即将到期</div>
                        <div
                          className={clsx(
                            'num text-base font-semibold',
                            item.endingSoonCount > 0
                              ? 'text-[#B36B00] dark:text-[#FFB340]'
                              : 'text-faint'
                          )}
                        >
                          {item.endingSoonCount}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-faint">均分(估)</div>
                        <div className="num text-base font-semibold text-ink dark:text-[#F5F5F7]">
                          {item.avgScore ?? '—'}
                        </div>
                      </div>
                    </div>

                    {/* Top Types */}
                    <div className="mt-3 flex flex-wrap gap-1">
                      {item.topTypes.map((label) => (
                        <span
                          key={label}
                          className="text-[11px] px-2 py-0.5 rounded-full bg-panel dark:bg-white/10 text-muted dark:text-[#A1A1A6]"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Latest / Featured Activity Preview */}
                  <div className="mt-3 pt-2.5 border-t border-black/[0.05] dark:border-white/[0.08] flex items-center justify-between gap-2">
                    <span className="text-xs text-muted dark:text-[#A1A1A6] truncate">
                      {item.featuredTitle}
                    </span>
                    <span className="text-[11px] text-accent font-medium shrink-0 group-hover:underline">
                      查看全部
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};
