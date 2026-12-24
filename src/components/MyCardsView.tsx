import React, { useMemo } from 'react';
import clsx from 'clsx';
import { useMyCards } from '../hooks/useMyCards';
import { filterActivitiesByMyCards } from '../lib/myCards';
import {
  ActivityIndexItem,
  Bank,
  USER_CARD_LEVEL_LABELS,
} from '../types/activity';
import { ActivityTable } from './ActivityTable';
import { BankBadge, CardBrandBadge } from './Badges';
import { CreditCardIcon, PlusIcon, TrashIcon } from './Icons';

interface MyCardsViewProps {
  activities: ActivityIndexItem[];
  banks: Bank[];
  excludedNingboCount: number;
}

const QUICK_PRESETS: Array<{
  label: string;
  bankCode: string;
  cardLevel: 'standard' | 'platinum' | 'cobrand';
  cardBrands: string[];
  cardName: string;
}> = [
  { label: '招商银行 · 标准/白金卡', bankCode: 'CMB', cardLevel: 'platinum', cardBrands: ['银联', 'Visa'], cardName: '经典白金卡' },
  { label: '工商银行 · 银联信用卡', bankCode: 'ICBC', cardLevel: 'standard', cardBrands: ['银联'], cardName: '工行个人信用卡' },
  { label: '农业银行 · 银联信用卡', bankCode: 'ABC', cardLevel: 'standard', cardBrands: ['银联'], cardName: '农行个人信用卡' },
  { label: '浙商银行 · 红利卡', bankCode: 'CZBANK', cardLevel: 'cobrand', cardBrands: ['银联'], cardName: '浙商红利信用卡' },
  { label: '杭州银行 · 个人信用卡', bankCode: 'HZBANK', cardLevel: 'standard', cardBrands: ['银联'], cardName: '杭州银行个人信用卡' },
  { label: '浙江农商 · 丰收信用卡', bankCode: 'ZJRCU', cardLevel: 'standard', cardBrands: ['银联'], cardName: '丰收信用卡' },
];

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

  const matchedActivities = useMemo(
    () => matchedEntries.map((e) => e.activity),
    [matchedEntries]
  );

  // Per-card matched count for quick card pills
  const perCardCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const card of cards) {
      map.set(card.id, filterActivitiesByMyCards(activities, [card]).length);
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
            建立我的银行卡清单，只看我能参加的活动
          </h2>
          <p className="text-sm text-muted dark:text-[#A1A1A6]">
            保存您持有的发卡银行、卡类型与卡组织，系统自动按发卡行、卡等级与卡组织精准匹配活动清单。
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

  const newMatchedCount = matchedActivities.filter((a) => a.is_new && a.status !== 'ended').length;
  const endingMatchedCount = matchedActivities.filter((a) => a.status === 'ending_soon').length;
  const coveredBankCount = new Set(cards.map((c) => c.bankCode)).size;

  return (
    <div className="space-y-5">
      {/* Wallet Summary & Saved Cards Strip */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink dark:text-[#F5F5F7] flex items-center gap-2">
              <span>我的银行卡清单</span>
              <span className="num text-xs font-medium px-2 py-0.5 rounded-full bg-accent/12 text-accent">
                {cards.length} 张卡 · 匹配 {matchedActivities.length} 条活动
              </span>
            </h2>
            <p className="text-xs text-faint mt-0.5 num">
              覆盖 {coveredBankCount} 家银行 · 近 3 天新上线 {newMatchedCount} 条 · 7 天内到期{' '}
              {endingMatchedCount} 条
            </p>
          </div>

          <button
            type="button"
            onClick={() => setWalletOpen(true)}
            className="min-h-[38px] px-3.5 rounded-[10px] bg-accent text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>管理 / 添加卡片</span>
          </button>
        </div>

        {/* Interactive Saved Card Pills (click any card to focus on just that card) */}
        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActiveCardFilterId(null)}
            className={clsx(
              'shrink-0 rounded-[14px] px-4 py-3 border text-left transition flex flex-col justify-between min-w-[120px]',
              activeCardFilterId === null
                ? 'bg-ink text-white border-ink dark:bg-[#F5F5F7] dark:text-black dark:border-[#F5F5F7]'
                : 'bg-panel/70 dark:bg-white/[0.05] border-black/[0.06] dark:border-white/10 text-ink dark:text-[#F5F5F7]'
            )}
          >
            <span className="text-xs font-semibold">全部持卡</span>
            <span className="num text-[11px] opacity-80 mt-2">
              共 {filterActivitiesByMyCards(activities, cards).length} 条活动
            </span>
          </button>

          {cards.map((card) => {
            const bank = bankMap.get(card.bankCode);
            const selected = activeCardFilterId === card.id;
            const matchCount = perCardCount.get(card.id) ?? 0;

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
                  'shrink-0 min-w-[205px] max-w-[240px] rounded-[14px] p-3 border text-left cursor-pointer transition flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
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
                    {card.cardBrands.slice(0, 2).map((b) => (
                      <CardBrandBadge key={b} brand={b} compact />
                    ))}
                  </div>
                  <span className="num text-[11px] font-semibold text-accent shrink-0">
                    {matchCount} 条适配
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Matched Activities Table / Cards */}
      <ActivityTable
        activities={matchedActivities}
        banks={banks}
        excludedNingboCount={excludedNingboCount}
      />
    </div>
  );
};
