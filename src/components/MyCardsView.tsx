import React, { useMemo, useState } from 'react';
import clsx from 'clsx';
import { useMyCards } from '../hooks/useMyCards';
import { filterActivitiesByMyCards, getEffectiveCardBrands } from '../lib/myCards';
import {
  ActivityIndexItem,
  Bank,
  USER_CARD_LEVEL_LABELS,
} from '../types/activity';
import { BankBadge, CardBrandBadge } from './Badges';
import { CreditCardIcon, PlusIcon, TrashIcon } from './Icons';
import { QuickBrowseList } from './QuickBrowseList';

interface MyCardsViewProps {
  activities: ActivityIndexItem[];
  banks: Bank[];
  excludedNingboCount: number;
}

const QUICK_PRESETS: Array<{
  label: string;
  bankCode: string;
  cardLevel: 'standard' | 'platinum' | 'diamond' | 'cobrand';
  cardBrands: string[];
  cardName: string;
}> = [
  { label: '招商银行 · 百夫长白金卡 (AMEX)', bankCode: 'CMB', cardLevel: 'diamond', cardBrands: ['AMEX'], cardName: '招商银行百夫长白金卡' },
  { label: '招商银行 · 经典白金卡', bankCode: 'CMB', cardLevel: 'platinum', cardBrands: ['银联', 'Visa'], cardName: '招商银行经典白金卡' },
  { label: '工商银行 · 银联信用卡', bankCode: 'ICBC', cardLevel: 'standard', cardBrands: ['银联'], cardName: '工行个人信用卡' },
  { label: '农业银行 · Visa全球支付白金卡', bankCode: 'ABC', cardLevel: 'platinum', cardBrands: ['Visa'], cardName: '农行Visa全球支付白金卡' },
  { label: '浙商银行 · 红利卡', bankCode: 'CZBANK', cardLevel: 'cobrand', cardBrands: ['银联'], cardName: '浙商红利信用卡' },
  { label: '杭州银行 · 个人信用卡', bankCode: 'HZBANK', cardLevel: 'standard', cardBrands: ['银联'], cardName: '杭州银行个人信用卡' },
];

type MatchSourceFilter = 'all' | 'issuer' | 'network';

export const MyCardsView: React.FC<MyCardsViewProps> = ({
  activities,
  banks,
  excludedNingboCount,
}) => {
  const cards = useMyCards((s) => s.cards);
  const addCard = useMyCards((s) => s.addCard);
  const removeCard = useMyCards((s) => s.removeCard);
  const setWalletOpen = useMyCards((s) => s.setWalletOpen);
  const activeCardFilterId = useMyCards((s) => s.activeCardFilterId);
  const setActiveCardFilterId = useMyCards((s) => s.setActiveCardFilterId);

  const [sourceFilter, setSourceFilter] = useState<MatchSourceFilter>('all');

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const effectiveCards = useMemo(
    () =>
      activeCardFilterId ? cards.filter((c) => c.id === activeCardFilterId) : cards,
    [cards, activeCardFilterId]
  );

  const matchedEntries = useMemo(
    () => filterActivitiesByMyCards(activities, effectiveCards),
    [activities, effectiveCards]
  );

  const issuerMatchedCount = useMemo(
    () => matchedEntries.filter((e) => !e.match.isNetworkMatch).length,
    [matchedEntries]
  );
  const networkMatchedCount = useMemo(
    () => matchedEntries.filter((e) => e.match.isNetworkMatch).length,
    [matchedEntries]
  );

  const displayedActivities = useMemo(() => {
    if (sourceFilter === 'issuer') {
      return matchedEntries.filter((e) => !e.match.isNetworkMatch).map((e) => e.activity);
    }
    if (sourceFilter === 'network') {
      return matchedEntries.filter((e) => e.match.isNetworkMatch).map((e) => e.activity);
    }
    return matchedEntries.map((e) => e.activity);
  }, [matchedEntries, sourceFilter]);

  // Per-card matched count (total + card-network breakdown)
  const perCardStats = useMemo(() => {
    const map = new Map<string, { total: number; network: number }>();
    for (const card of cards) {
      const hits = filterActivitiesByMyCards(activities, [card]);
      map.set(card.id, {
        total: hits.length,
        network: hits.filter((h) => h.match.isNetworkMatch).length,
      });
    }
    return map;
  }, [activities, cards]);

  // Empty Wallet Onboarding
  if (cards.length === 0) {
    return (
      <div className="rounded-[20px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-6 sm:p-10 text-center space-y-6">
        <div className="w-12 h-12 mx-auto rounded-[14px] bg-accent/12 text-accent flex items-center justify-center">
          <CreditCardIcon className="w-6 h-6" />
        </div>
        <div className="max-w-md mx-auto space-y-2">
          <h2 className="text-lg font-semibold text-ink dark:text-[#F5F5F7]">
            建立我的银行卡清单，同时匹配发卡行与卡组织活动
          </h2>
          <p className="text-sm text-muted dark:text-[#A1A1A6]">
            保存您持有的发卡银行、卡种与卡组织（银联 / Visa / Mastercard / AMEX / JCB），系统自动同时匹配发卡行活动与对应卡组织专属礼遇。
          </p>
          <p className="text-xs text-faint">
            隐私说明：仅保存在本机浏览器 localStorage，不收集卡号，不上传服务器。
          </p>
        </div>

        <button
          type="button"
          onClick={() => setWalletOpen(true)}
          className="min-h-[44px] px-6 rounded-[12px] bg-accent text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <PlusIcon className="w-4 h-4" />
          <span>添加我的第一张银行卡</span>
        </button>

        <div className="pt-4 border-t border-black/[0.06] dark:border-white/10 space-y-3">
          <div className="text-xs text-faint">或点击下方常见卡片一键快速添加：</div>
          <div className="flex flex-wrap justify-center gap-2">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  addCard({
                    bankCode: preset.bankCode,
                    cardLevel: preset.cardLevel,
                    cardBrands: preset.cardBrands,
                    cardName: preset.cardName,
                  })
                }
                className="px-3 py-1.5 rounded-full bg-panel dark:bg-white/10 text-xs font-medium text-ink dark:text-[#F5F5F7] hover:bg-accent/12 hover:text-accent transition"
              >
                + {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const coveredBankCount = new Set(cards.map((c) => c.bankCode)).size;
  const coveredNetworks = Array.from(
    new Set(cards.flatMap((c) => getEffectiveCardBrands(c)))
  );

  return (
    <div className="space-y-4">
      {/* Wallet Summary & Saved Cards Strip */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink dark:text-[#F5F5F7] flex items-center gap-2 flex-wrap">
              <span>我的银行卡清单</span>
              <span className="num text-xs font-medium px-2 py-0.5 rounded-full bg-accent/12 text-accent">
                {cards.length} 张卡 · 共匹配 {matchedEntries.length} 条
              </span>
              {networkMatchedCount > 0 && (
                <span className="num text-xs font-medium px-2 py-0.5 rounded-full bg-[#6E40C9]/12 text-[#6E40C9] dark:text-[#C59BFF]">
                  含 {networkMatchedCount} 条卡组织权益
                </span>
              )}
            </h2>
            <p className="text-xs text-faint mt-0.5 num">
              已覆盖 {coveredBankCount} 家发卡行 · 持有卡组织：{coveredNetworks.join(' / ') || '—'}（自动跨行匹配对应卡组织活动）
            </p>
          </div>

          <button
            type="button"
            onClick={() => setWalletOpen(true)}
            className="min-h-[36px] px-3.5 rounded-[10px] bg-accent text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>管理 / 添加卡片</span>
          </button>
        </div>

        {/* Interactive Saved Card Pills */}
        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActiveCardFilterId(null)}
            className={clsx(
              'shrink-0 rounded-[14px] px-4 py-3 border text-left transition flex flex-col justify-between min-w-[125px]',
              activeCardFilterId === null
                ? 'bg-ink text-white border-ink dark:bg-[#F5F5F7] dark:text-black dark:border-[#F5F5F7]'
                : 'bg-panel/70 dark:bg-white/[0.05] border-black/[0.06] dark:border-white/10 text-ink dark:text-[#F5F5F7]'
            )}
          >
            <span className="text-xs font-semibold">全部持卡</span>
            <span className="num text-[11px] opacity-80 mt-2">
              共 {filterActivitiesByMyCards(activities, cards).length} 条适配
            </span>
          </button>

          {cards.map((card) => {
            const bank = bankMap.get(card.bankCode);
            const selected = activeCardFilterId === card.id;
            const stats = perCardStats.get(card.id) ?? { total: 0, network: 0 };
            const brands = getEffectiveCardBrands(card);

            return (
              <div
                key={card.id}
                onClick={() => setActiveCardFilterId(selected ? null : card.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveCardFilterId(selected ? null : card.id);
                  }
                }}
                className={clsx(
                  'shrink-0 min-w-[215px] max-w-[255px] rounded-[14px] p-3 border text-left cursor-pointer transition flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  selected
                    ? 'bg-accent/10 border-accent ring-1 ring-accent/30'
                    : 'bg-panel/60 dark:bg-white/[0.04] border-black/[0.06] dark:border-white/10 hover:border-black/20 dark:hover:border-white/25'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <BankBadge name={bank?.name ?? card.bankCode} bank={bank} />
                    <div className="text-[11px] text-muted dark:text-[#A1A1A6] truncate mt-0.5">
                      {card.cardName || USER_CARD_LEVEL_LABELS[card.cardLevel]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeCard(card.id);
                    }}
                    aria-label={`删除 ${bank?.short_name ?? card.bankCode}`}
                    className="p-1 rounded text-faint hover:text-danger hover:bg-danger/10 transition shrink-0"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {brands.slice(0, 2).map((b) => (
                      <CardBrandBadge key={b} brand={b} compact />
                    ))}
                  </div>
                  <span className="num text-[11px] font-semibold text-accent shrink-0">
                    {stats.total} 条{stats.network > 0 ? `（含卡组织${stats.network}）` : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Issuer vs Card Network Sub-Filter */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
          <span className="text-xs text-faint">权益提供方：</span>
          {(
            [
              { key: 'all', label: `全部适配 (${matchedEntries.length})` },
              { key: 'issuer', label: `发卡行活动 (${issuerMatchedCount})` },
              { key: 'network', label: `卡组织权益 (${networkMatchedCount})` },
            ] as Array<{ key: MatchSourceFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSourceFilter(tab.key)}
              className={clsx(
                'h-7 px-3 rounded-full text-xs font-medium transition num',
                sourceFilter === tab.key
                  ? tab.key === 'network'
                    ? 'bg-[#6E40C9] text-white'
                    : 'bg-ink dark:bg-[#F5F5F7] text-bg dark:text-black'
                  : 'bg-panel dark:bg-white/[0.07] text-muted hover:text-ink dark:hover:text-white'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Matched Activities List (Cards + Table toggle) */}
      <QuickBrowseList
        activities={displayedActivities}
        banks={banks}
        excludedNingboCount={excludedNingboCount}
      />
    </div>
  );
};
