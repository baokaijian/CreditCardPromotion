import React, { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { useFilters } from '../hooks/useFilters';
import { useMyCards } from '../hooks/useMyCards';
import {
  BankCardCatalogItem,
  filterActivitiesByMyCards,
  getBankCardCatalog,
  INTERNATIONAL_BRANDS,
  sanitizeCardBrands,
} from '../lib/myCards';
import {
  ActivityIndexItem,
  Bank,
  CARD_BRAND_OPTIONS,
  USER_CARD_LEVEL_LABELS,
  USER_CARD_LEVEL_ORDER,
  UserCard,
  UserCardLevel,
} from '../types/activity';
import { BankBadge, CardBrandBadge } from './Badges';
import { CloseIcon, CreditCardIcon, PlusIcon, TrashIcon } from './Icons';

interface MyCardsModalProps {
  banks: Bank[];
  activities: ActivityIndexItem[];
}

const CUSTOM_CARD_VALUE = '__custom__';

export const MyCardsModal: React.FC<MyCardsModalProps> = ({ banks, activities }) => {
  const walletOpen = useMyCards((s) => s.walletOpen);
  const setWalletOpen = useMyCards((s) => s.setWalletOpen);
  const cards = useMyCards((s) => s.cards);
  const addCard = useMyCards((s) => s.addCard);
  const removeCard = useMyCards((s) => s.removeCard);
  const setViewMode = useFilters((s) => s.setViewMode);

  const activeBanks = useMemo(
    () => banks.filter((b) => b.active && b.tier !== 'NETWORK'),
    [banks]
  );
  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const [bankFilter, setBankFilter] = useState<string>('');
  const [bankCode, setBankCode] = useState<string>('CMB');
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>('');
  const [cardLevel, setCardLevel] = useState<UserCardLevel>('diamond');
  const [cardBrands, setCardBrands] = useState<string[]>(['AMEX']);
  const [customCardName, setCustomCardName] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const lastInitializedBankRef = useRef<string>('');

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

  useEffect(() => {
    if (filteredBanks.length > 0 && !filteredBanks.some((b) => b.code === bankCode)) {
      setBankCode(filteredBanks[0].code);
    }
  }, [filteredBanks, bankCode]);

  const selectedBank = bankMap.get(bankCode);

  const bankCardCatalog = useMemo<BankCardCatalogItem[]>(
    () => getBankCardCatalog(bankCode, activities, selectedBank?.short_name),
    [bankCode, activities, selectedBank?.short_name]
  );

  // 仅当 bankCode 切换时自动初始化该行第一张默认卡，避免用户微调等级/自定义输入后被意外重置
  useEffect(() => {
    if (bankCode && lastInitializedBankRef.current !== bankCode && bankCardCatalog.length > 0) {
      lastInitializedBankRef.current = bankCode;
      const first = bankCardCatalog[0];
      setSelectedCatalogId(first.id);
      setCardLevel(first.level);
      setCardBrands(first.brands.length > 0 ? first.brands : ['银联']);
      setCustomCardName('');
    }
  }, [bankCode, bankCardCatalog]);

  const groupedCatalog = useMemo(() => {
    return USER_CARD_LEVEL_ORDER.map((lvl) => ({
      level: lvl,
      label: USER_CARD_LEVEL_LABELS[lvl],
      items: bankCardCatalog.filter((c) => c.level === lvl),
    })).filter((g) => g.items.length > 0);
  }, [bankCardCatalog]);

  const selectedCatalogItem = useMemo(
    () => bankCardCatalog.find((c) => c.id === selectedCatalogId) ?? null,
    [bankCardCatalog, selectedCatalogId]
  );

  const effectiveCardName =
    selectedCatalogId === CUSTOM_CARD_VALUE
      ? customCardName.trim()
      : selectedCatalogItem?.name ?? '';

  const previewStats = useMemo(() => {
    const draftCard: UserCard = {
      id: 'preview',
      bankCode,
      cardLevel,
      cardBrands,
      cardName: effectiveCardName || undefined,
      createdAt: '',
    };
    const activeActs = activities.filter((a) => a.status !== 'ended');
    const hits = filterActivitiesByMyCards(activeActs, [draftCard]);
    const network = hits.filter((h) => h.match.isNetworkMatch).length;
    return { total: hits.length, issuer: hits.length - network, network };
  }, [activities, bankCode, cardLevel, cardBrands, effectiveCardName]);

  if (!walletOpen) return null;

  const handleBankFilterChange = (val: string) => {
    setBankFilter(val);
    const q = val.trim().toLowerCase();
    if (!q) return;
    const matches = activeBanks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.short_name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q)
    );
    if (matches.length > 0 && !matches.some((b) => b.code === bankCode)) {
      setBankCode(matches[0].code);
    }
  };

  const handleSelectCatalogCard = (id: string) => {
    setSelectedCatalogId(id);
    if (id === CUSTOM_CARD_VALUE) return;
    const found = bankCardCatalog.find((c) => c.id === id);
    if (found) {
      setCardLevel(found.level);
      setCardBrands(found.brands.length > 0 ? found.brands : ['银联']);
    }
  };

  // 点击卡类型标签时，自动联动选中该类型下的第一张标准卡，免去反复翻找
  const handleSelectLevel = (lvl: UserCardLevel) => {
    setCardLevel(lvl);
    if (selectedCatalogId !== CUSTOM_CARD_VALUE) {
      const matchInLevel = bankCardCatalog.find((c) => c.level === lvl);
      if (matchInLevel) {
        setSelectedCatalogId(matchInLevel.id);
        setCardBrands(matchInLevel.brands.length > 0 ? matchInLevel.brands : ['银联']);
      }
    }
  };

  const toggleBrand = (brand: string) => {
    setCardBrands((prev) => {
      if (prev.includes(brand)) {
        return prev.length > 1 ? prev.filter((b) => b !== brand) : prev;
      }
      // 国际卡组织（Visa/Mastercard/AMEX/JCB/大来）严格互斥，单张卡不可同时选两个国际卡组织
      if (INTERNATIONAL_BRANDS.has(brand)) {
        const nonIntl = prev.filter((b) => !INTERNATIONAL_BRANDS.has(b));
        return sanitizeCardBrands([...nonIntl, brand]);
      }
      return sanitizeCardBrands([...prev, brand]);
    });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankCode) return;

    const { added } = addCard({
      bankCode,
      cardLevel,
      cardBrands,
      cardName: effectiveCardName,
    });

    const bName = selectedBank?.short_name ?? bankCode;
    const displayCard = effectiveCardName || USER_CARD_LEVEL_LABELS[cardLevel];
    if (added) {
      setFeedbackMsg({ text: `已保存：${bName} · ${displayCard}`, tone: 'ok' });
      setBankFilter('');
      if (selectedCatalogId === CUSTOM_CARD_VALUE) {
        setCustomCardName('');
      }
    } else {
      setFeedbackMsg({ text: `清单中已有相同的「${bName} · ${displayCard}」`, tone: 'warn' });
    }
    window.setTimeout(() => setFeedbackMsg(null), 2600);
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
                每家银行已内置全 10 类卡种下拉菜单，无需手动输入即可精准匹配活动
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-ink dark:text-[#F5F5F7]">添加银行卡</h3>
              {feedbackMsg && (
                <span
                  className={clsx(
                    'text-xs font-medium',
                    feedbackMsg.tone === 'ok'
                      ? 'text-[#167934] dark:text-[#5EE07F]'
                      : 'text-[#B36B00] dark:text-[#FFB340]'
                  )}
                >
                  {feedbackMsg.text}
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
                  onChange={(e) => handleBankFilterChange(e.target.value)}
                  placeholder="输入关键字快速筛选（如 招商 / 浙商 / 杭州）"
                  className="h-10 px-3 rounded-[10px] bg-bg dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-black/[0.08] dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <select
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  aria-label="发卡银行"
                  className="h-10 px-3 rounded-[10px] bg-bg dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {filteredBanks.length === 0 ? (
                    <option value="">未找到匹配银行</option>
                  ) : (
                    (['T1', 'T2', 'T3'] as const).map((tier) => {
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
                    })
                  )}
                </select>
              </div>
              {bankFilter.trim() && filteredBanks.length > 1 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {filteredBanks.slice(0, 6).map((b) => (
                    <button
                      key={b.code}
                      type="button"
                      onClick={() => setBankCode(b.code)}
                      className={clsx(
                        'px-2.5 py-1 rounded-full text-[11px] font-medium border transition',
                        b.code === bankCode
                          ? 'bg-accent text-white border-accent'
                          : 'bg-bg dark:bg-[#1C1C1E] text-muted border-black/[0.08] dark:border-white/12'
                      )}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Card Type Quick Selector (All 10 Types, linked to Card Dropdown) */}
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-muted">
                2. 卡类型 / 等级（全 10 类覆盖，点击自动定位下方卡种）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {USER_CARD_LEVEL_ORDER.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleSelectLevel(lvl)}
                    className={clsx(
                      'px-2.5 py-1 rounded-full text-xs font-medium border transition',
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

            {/* 3. Per-Bank Grouped Card Dropdown covering ALL 10 Card Types */}
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-muted">
                3. 选择「{selectedBank?.short_name ?? bankCode}」具体银行卡（共 {bankCardCatalog.length} 个标准选项）
              </label>
              <select
                value={selectedCatalogId}
                onChange={(e) => handleSelectCatalogCard(e.target.value)}
                aria-label="具体银行卡种"
                className="w-full h-10 px-3 rounded-[10px] bg-bg dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {groupedCatalog.map((group) => (
                  <optgroup key={group.level} label={group.label}>
                    {group.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}（{item.brands.join('/')}）
                      </option>
                    ))}
                  </optgroup>
                ))}
                <optgroup label="其他">
                  <option value={CUSTOM_CARD_VALUE}>+ 自定义输入未列出的卡种名称…</option>
                </optgroup>
              </select>

              {selectedCatalogId === CUSTOM_CARD_VALUE && (
                <input
                  type="text"
                  value={customCardName}
                  onChange={(e) => setCustomCardName(e.target.value)}
                  placeholder="输入您的具体卡种名称（选填）"
                  className="w-full h-10 px-3 rounded-[10px] bg-bg dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-black/[0.08] dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-accent"
                />
              )}
            </div>

            {/* 4. Card Brands */}
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-muted">
                4. 卡组织（单标卡选 1 个；双标卡仅限「银联 + 1 个国际卡组织」，国际卡组织互斥）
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

            {/* Live Match Preview + Explicit Submit Button */}
            <div className="rounded-[10px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted">预计匹配进行中活动（含卡组织权益）</span>
              <span className="num font-semibold text-accent">
                {previewStats.total} 条
                <span className="text-[11px] font-normal text-muted ml-1">
                  （发卡行 {previewStats.issuer} + 卡组织 {previewStats.network}）
                </span>
              </span>
            </div>

            <button
              type="submit"
              disabled={!bankCode || filteredBanks.length === 0}
              className="w-full min-h-[44px] px-4 rounded-[12px] bg-accent text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-40 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <PlusIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">
                添加「{selectedBank?.short_name ?? bankCode} · {effectiveCardName || USER_CARD_LEVEL_LABELS[cardLevel]}」
              </span>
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
                还没有添加银行卡，选择银行和具体卡种添加后即可自动筛选适合您参加的活动。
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
