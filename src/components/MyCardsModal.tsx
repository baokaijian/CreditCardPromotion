import React, { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { useFilters } from '../hooks/useFilters';
import { useMyCards } from '../hooks/useMyCards';
import { getSuggestedCardNames } from '../lib/myCards';
import {
  ActivityIndexItem,
  Bank,
  CARD_BRAND_OPTIONS,
  USER_CARD_LEVEL_LABELS,
  UserCardLevel,
} from '../types/activity';
import { BankBadge, CardBrandBadge } from './Badges';
import { CloseIcon, CreditCardIcon, PlusIcon, TrashIcon } from './Icons';

interface MyCardsModalProps {
  banks: Bank[];
  activities: ActivityIndexItem[];
}

const LEVELS: UserCardLevel[] = [
  'standard',
  'platinum',
  'diamond',
  'car_owner',
  'cobrand',
  'new_user',
];

export const MyCardsModal: React.FC<MyCardsModalProps> = ({ banks, activities }) => {
  const walletOpen = useMyCards((s) => s.walletOpen);
  const setWalletOpen = useMyCards((s) => s.setWalletOpen);
  const cards = useMyCards((s) => s.cards);
  const addCard = useMyCards((s) => s.addCard);
  const removeCard = useMyCards((s) => s.removeCard);
  const setViewMode = useFilters((s) => s.setViewMode);

  const activeBanks = useMemo(() => banks.filter((b) => b.active), [banks]);
  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const [bankCode, setBankCode] = useState<string>('CMB');
  const [cardLevel, setCardLevel] = useState<UserCardLevel>('standard');
  const [cardBrands, setCardBrands] = useState<string[]>(['银联']);
  const [cardName, setCardName] = useState<string>('');
  const [bankFilter, setBankFilter] = useState<string>('');
  const [justAddedMsg, setJustAddedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!walletOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWalletOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = orig;
    };
  }, [walletOpen, setWalletOpen]);

  const filteredBanks = useMemo(() => {
    const q = bankFilter.trim().toLowerCase();
    if (!q) return activeBanks;
    return activeBanks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.short_name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q)
    );
  }, [activeBanks, bankFilter]);

  const suggestedNames = useMemo(
    () => getSuggestedCardNames(bankCode, activities),
    [bankCode, activities]
  );

  if (!walletOpen) return null;

  const toggleBrand = (brand: string) => {
    setCardBrands((prev) => {
      if (prev.includes(brand)) {
        return prev.length > 1 ? prev.filter((b) => b !== brand) : prev;
      }
      return [...prev, brand];
    });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankCode) return;
    addCard({
      bankCode,
      cardLevel,
      cardBrands,
      cardName,
    });
    const bName = bankMap.get(bankCode)?.short_name ?? bankCode;
    setJustAddedMsg(`已保存：${bName} · ${cardName.trim() || USER_CARD_LEVEL_LABELS[cardLevel]}`);
    setCardName('');
    window.setTimeout(() => setJustAddedMsg(null), 2400);
  };

  const handleDoneAndView = () => {
    setWalletOpen(false);
    setViewMode('my_cards');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/45"
        onClick={() => setWalletOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="管理我的银行卡清单"
        className="relative z-10 w-full sm:max-w-2xl max-h-[92dvh] rounded-t-[22px] sm:rounded-[22px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06] dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[10px] bg-accent/12 text-accent flex items-center justify-center shrink-0">
              <CreditCardIcon className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink dark:text-[#F5F5F7]">
                我的银行卡清单
              </h2>
              <p className="text-[11px] text-faint">
                仅保存在您的本机浏览器，不录入卡号，用于智能匹配您可参与的活动
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setWalletOpen(false)}
            aria-label="关闭我的卡包"
            className="w-9 h-9 rounded-full bg-panel dark:bg-white/10 text-muted hover:text-ink dark:hover:text-white flex items-center justify-center"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6">
          {/* Add Card Form */}
          <form
            onSubmit={handleAdd}
            className="rounded-[16px] bg-panel/70 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/10 p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-ink dark:text-[#F5F5F7]">添加银行卡</h3>
              {justAddedMsg && (
                <span className="text-xs font-medium text-[#167934] dark:text-[#5EE07F]">
                  {justAddedMsg}
                </span>
              )}
            </div>

            {/* 1. Bank Selection */}
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-muted">
                1. 选择发卡银行
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="search"
                  value={bankFilter}
                  onChange={(e) => setBankFilter(e.target.value)}
                  placeholder="快速检索银行（如 招商 / 杭州 / 浙商）"
                  className="h-10 px-3 rounded-[10px] bg-bg dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-black/[0.08] dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <select
                  value={bankCode}
                  onChange={(e) => {
                    setBankCode(e.target.value);
                    setCardName('');
                  }}
                  aria-label="发卡银行"
                  className="h-10 px-3 rounded-[10px] bg-bg dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {(['T1', 'T2', 'T3'] as const).map((tier) => {
                    const group = filteredBanks.filter((b) => b.tier === tier);
                    if (group.length === 0) return null;
                    const label =
                      tier === 'T1'
                        ? 'T1 全国性银行'
                        : tier === 'T2'
                          ? 'T2 浙江法人银行'
                          : 'T3 城商 / 宁波 / 外资行';
                    return (
                      <optgroup key={tier} label={label}>
                        {group.map((b) => (
                          <option key={b.code} value={b.code}>
                            {b.name}（{b.group}）
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* 2. Card Type / Level */}
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-muted">2. 选择卡类型 / 等级</div>
              <div className="flex flex-wrap gap-1.5">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCardLevel(lvl)}
                    className={clsx(
                      'px-3 py-1.5 rounded-full text-xs font-medium border transition',
                      cardLevel === lvl
                        ? 'bg-ink text-white border-ink dark:bg-[#F5F5F7] dark:text-black dark:border-[#F5F5F7]'
                        : 'bg-bg dark:bg-[#1C1C1E] border-black/[0.08] dark:border-white/12 text-muted hover:text-ink dark:hover:text-white'
                    )}
                  >
                    {USER_CARD_LEVEL_LABELS[lvl]}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Card Brands */}
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-muted">
                3. 选择卡组织（双标卡可多选）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CARD_BRAND_OPTIONS.map((brand) => {
                  const selected = cardBrands.includes(brand);
                  return (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => toggleBrand(brand)}
                      className={clsx(
                        'px-3 py-1.5 rounded-full text-xs font-medium border transition',
                        selected
                          ? 'bg-accent text-white border-accent'
                          : 'bg-bg dark:bg-[#1C1C1E] border-black/[0.08] dark:border-white/12 text-muted hover:text-ink dark:hover:text-white'
                      )}
                    >
                      {brand}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Optional Specific Card Name with Smart Suggestions */}
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-muted">
                4. 具体卡种名称（选填，填写后可更精准匹配专属卡活动）
              </label>
              <input
                type="text"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                placeholder="如：经典白金卡、红利信用卡、丰收信用卡、好车主卡"
                className="w-full h-10 px-3 rounded-[10px] bg-bg dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-black/[0.08] dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-accent"
              />
              {suggestedNames.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] text-faint">该行常见卡种：</span>
                  {suggestedNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setCardName(name)}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-bg dark:bg-white/10 text-muted hover:text-accent border border-black/[0.06] dark:border-white/10 transition"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-[12px] bg-accent text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <PlusIcon className="w-4 h-4" />
              <span>添加到我的银行卡清单</span>
            </button>
          </form>

          {/* Saved Cards List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-muted">
                已保存的银行卡（<span className="num">{cards.length}</span> 张）
              </h3>
            </div>

            {cards.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-black/15 dark:border-white/15 py-8 px-4 text-center text-xs text-faint">
                还没有添加银行卡，使用上方表单添加后即可自动筛选适合您参加的活动。
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {cards.map((card) => {
                  const bank = bankMap.get(card.bankCode);
                  return (
                    <div
                      key={card.id}
                      className="rounded-[14px] bg-bg dark:bg-[#242426] border border-black/[0.08] dark:border-white/12 p-3.5 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <BankBadge
                          name={bank?.name ?? card.bankCode}
                          tier={bank?.tier}
                          bank={bank}
                          showTier
                        />
                        <div className="text-xs font-medium text-ink dark:text-[#F5F5F7] truncate">
                          {card.cardName || USER_CARD_LEVEL_LABELS[card.cardLevel]}
                          {card.cardName && (
                            <span className="text-[11px] text-faint font-normal ml-1.5">
                              ({USER_CARD_LEVEL_LABELS[card.cardLevel]})
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {card.cardBrands.map((b) => (
                            <CardBrandBadge key={b} brand={b} compact />
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCard(card.id)}
                        aria-label={`移除 ${bank?.short_name ?? card.bankCode}`}
                        className="p-2 rounded-[8px] text-faint hover:text-danger hover:bg-danger/10 transition shrink-0"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-5 sm:px-6 pt-3 safe-pb border-t border-black/[0.06] dark:border-white/10 flex items-center justify-between gap-3">
          <span className="text-[11px] text-faint">本机持久保存，随时可增删修改</span>
          <button
            type="button"
            onClick={handleDoneAndView}
            className="min-h-[42px] px-5 rounded-[12px] bg-ink text-white dark:bg-[#F5F5F7] dark:text-black text-xs font-semibold hover:opacity-90 transition"
          >
            {cards.length > 0 ? '查看适合我的活动' : '完成'}
          </button>
        </div>
      </div>
    </div>
  );
};
