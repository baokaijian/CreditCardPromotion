import React, { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { useCommunityNotes } from '../hooks/useCommunityNotes';
import { useFilters } from '../hooks/useFilters';
import { useMyCards } from '../hooks/useMyCards';
import { launchBankApp } from '../lib/appLauncher';
import {
  Bank,
  COMMUNITY_CATEGORY_LABELS,
  COMMUNITY_HEAT_LABELS,
  COMMUNITY_PLATFORM_LABELS,
  CommunityActivity,
  CommunityCategory,
  CommunityHeatLevel,
  CommunityPlatform,
} from '../types/activity';
import { BankBadge, StatusBadge } from './Badges';
import {
  ArrowLeftIcon,
  CloseIcon,
  ExternalLinkIcon,
  InfoIcon,
  PlusIcon,
  SearchIcon,
  SmartphoneIcon,
  TrashIcon,
} from './Icons';

interface CommunityViewProps {
  communityActivities: CommunityActivity[];
  banks: Bank[];
}

const COMMUNITY_PORTALS: Array<{
  platform: CommunityPlatform;
  name: string;
  desc: string;
  url: string;
}> = [
  {
    platform: 'flyert',
    name: '飞客茶馆（FlyerT）',
    desc: '信用卡板块 · 高端卡/里程/肉测反馈',
    url: 'https://www.flyert.com.cn/',
  },
  {
    platform: 'smzdm',
    name: '什么值得买（SMZDM）',
    desc: '信用卡优惠 · 立减金/叠券攻略',
    url: 'https://www.smzdm.com/fenlei/xinyongka/',
  },
  {
    platform: '51credit',
    name: '我爱卡社区',
    desc: '卡友交流 · 特邀/批卡/提额讨论',
    url: 'https://bbs.51credit.com/',
  },
];

const PLATFORM_STYLE: Record<CommunityPlatform, string> = {
  flyert: 'bg-[#0071E3]/12 text-[#005BB5] dark:text-[#5AC8FA]',
  smzdm: 'bg-[#D93829]/12 text-[#B8281B] dark:text-[#FF786B]',
  '51credit': 'bg-[#B36B00]/14 text-[#8F5500] dark:text-[#FFB340]',
  cardholder: 'bg-[#167934]/12 text-[#167934] dark:text-[#5EE07F]',
};

const HEAT_STYLE: Record<CommunityHeatLevel, string> = {
  hot: 'bg-danger/12 text-danger',
  verified_tip: 'bg-ok/15 text-[#167934] dark:text-[#5EE07F]',
  targeted_only: 'bg-warn/18 text-[#9E5E00] dark:text-[#FFB340]',
};

const PLATFORM_LIST: CommunityPlatform[] = ['flyert', 'smzdm', '51credit', 'cardholder'];
const CATEGORY_LIST: CommunityCategory[] = [
  'targeted',
  'stacking',
  'points_mileage',
  'overseas_pay',
  'retention_benefit',
  'alert',
];

export const CommunityView: React.FC<CommunityViewProps> = ({ communityActivities, banks }) => {
  const returnToOfficial = useFilters((s) => s.returnToOfficial);
  const communityBankCode = useFilters((s) => s.communityBankCode);
  const setCommunityBankCode = useFilters((s) => s.setCommunityBankCode);
  const globalSearch = useFilters((s) => s.search);

  const myCards = useMyCards((s) => s.cards);
  const myBankCodes = useMemo(() => new Set(myCards.map((c) => c.bankCode)), [myCards]);

  const userNotes = useCommunityNotes((s) => s.notes);
  const addNote = useCommunityNotes((s) => s.addNote);
  const removeNote = useCommunityNotes((s) => s.removeNote);

  const [platformFilter, setPlatformFilter] = useState<'all' | CommunityPlatform | 'local'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CommunityCategory>('all');
  const [bankFilter, setBankFilter] = useState<string>(communityBankCode ?? 'ALL');
  const [onlyMyBanks, setOnlyMyBanks] = useState(false);
  const [showEnded, setShowEnded] = useState(false);
  const [localSearch, setLocalSearch] = useState(globalSearch);
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  // Add-note form state
  const activeBanks = useMemo(() => banks.filter((b) => b.active), [banks]);
  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const [formBankCode, setFormBankCode] = useState<string>(
    communityBankCode || activeBanks[0]?.code || 'CMB'
  );
  const [formTitle, setFormTitle] = useState('');
  const [formPlatform, setFormPlatform] = useState<CommunityPlatform>('flyert');
  const [formCategory, setFormCategory] = useState<CommunityCategory>('targeted');
  const [formHeat, setFormHeat] = useState<CommunityHeatLevel>('verified_tip');
  const [formCardProducts, setFormCardProducts] = useState('');
  const [formEndDate, setFormEndDate] = useState('2027-06-30');
  const [formSourceUrl, setFormSourceUrl] = useState('https://www.flyert.com.cn/');
  const [formEntryPath, setFormEntryPath] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formFeedback, setFormFeedback] = useState('');

  useEffect(() => {
    if (communityBankCode) {
      setBankFilter(communityBankCode);
      setFormBankCode(communityBankCode);
    }
  }, [communityBankCode]);

  const mergedItems = useMemo(
    () => [...userNotes, ...communityActivities],
    [userNotes, communityActivities]
  );

  const bankOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of mergedItems) {
      counts.set(item.issuer_code, (counts.get(item.issuer_code) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([code, count]) => ({ code, bank: bankMap.get(code), count }))
      .filter((x) => x.bank)
      .sort((a, b) => b.count - a.count);
  }, [mergedItems, bankMap]);

  const filtered = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return mergedItems.filter((item) => {
      if (!showEnded && item.status === 'ended') return false;
      if (platformFilter === 'local' && !item.is_local_user_note) return false;
      if (platformFilter !== 'all' && platformFilter !== 'local' && item.source_platform !== platformFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (bankFilter !== 'ALL' && item.issuer_code !== bankFilter) return false;
      if (onlyMyBanks && myBankCodes.size > 0 && !myBankCodes.has(item.issuer_code)) return false;
      if (q) {
        const hay = [
          item.title,
          item.issuer_name,
          item.summary,
          item.entry_path,
          item.community_feedback,
          item.source_board,
          ...item.card_products,
          ...item.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    mergedItems,
    showEnded,
    platformFilter,
    categoryFilter,
    bankFilter,
    onlyMyBanks,
    myBankCodes,
    localSearch,
  ]);

  const activeCount = useMemo(
    () => mergedItems.filter((i) => i.status !== 'ended').length,
    [mergedItems]
  );

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const bank = bankMap.get(formBankCode) ?? activeBanks[0];
    if (!bank) return;
    addNote(
      {
        issuer_code: bank.code,
        title: formTitle,
        source_platform: formPlatform,
        source_url: formSourceUrl,
        category: formCategory,
        heat_level: formHeat,
        card_products: formCardProducts,
        end_date: formEndDate,
        summary: formSummary,
        entry_path: formEntryPath,
        community_feedback: formFeedback,
      },
      bank
    );
    setFormTitle('');
    setFormCardProducts('');
    setFormEntryPath('');
    setFormSummary('');
    setFormFeedback('');
    setAddFormOpen(false);
  };

  const handleOpenBankApp = (item: CommunityActivity) => {
    const bank = bankMap.get(item.issuer_code);
    if (!bank?.app_scheme) return;
    void launchBankApp(bank.app_scheme, item.entry_path || item.title, (res) => {
      if (res.copiedKeyword) {
        setLaunchNotice(`已复制路径提示“${item.entry_path || item.title}”，正在尝试唤起 ${bank.app_name ?? bank.short_name}`);
      } else {
        setLaunchNotice(`正在尝试唤起 ${bank.app_name ?? bank.short_name}`);
      }
      window.setTimeout(() => setLaunchNotice(null), 3500);
      if (res.status === 'fallback' && bank.official_url) {
        window.open(bank.official_url, '_blank', 'noopener,noreferrer');
      }
    });
  };

  const resetLocalFilters = () => {
    setPlatformFilter('all');
    setCategoryFilter('all');
    setBankFilter('ALL');
    setCommunityBankCode(null);
    setOnlyMyBanks(false);
    setLocalSearch('');
  };

  return (
    <div className="space-y-5">
      {/* Separation & Disclaimer Hero */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center rounded-full bg-warn/18 text-[#9E5E00] dark:text-[#FFB340] px-2.5 py-0.5 text-[11px] font-semibold">
                非官网渠道 · 与官方活动分开展示
              </span>
              <span className="text-xs text-faint num">
                当前收录有效参考 {activeCount} 条（含本地补充 {userNotes.length} 条）
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink dark:text-[#F5F5F7]">
              主流玩卡社区情报与卡友实测参考
            </h1>
            <p className="text-xs sm:text-[13px] text-muted dark:text-[#A1A1A6] leading-relaxed">
              整理自飞客茶馆（FlyerT）、什么值得买、我爱卡等主流社区的隐藏玩法、特邀消费挑战、年费挽留肉测与规则变动提醒，仅作攻略参考，不混入「银行官方活动」统计口径。特邀与区域玩法因人而异，参与前请务必在对应银行官方 App 核实资格与细则。
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setAddFormOpen((v) => !v)}
              className="h-9 px-3.5 rounded-[10px] bg-accent text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>补充社区线索</span>
            </button>
            <button
              type="button"
              onClick={returnToOfficial}
              className="h-9 px-3 rounded-[10px] bg-panel dark:bg-white/10 text-xs font-medium text-ink dark:text-[#F5F5F7] inline-flex items-center gap-1.5 hover:opacity-85 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span>返回官方活动</span>
            </button>
          </div>
        </div>

        {/* Direct Portals to Mainstream Communities */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          {COMMUNITY_PORTALS.map((portal) => (
            <a
              key={portal.platform}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-[12px] bg-panel/80 dark:bg-white/[0.04] hover:bg-panel dark:hover:bg-white/[0.08] border border-black/[0.05] dark:border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2 transition"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink dark:text-[#F5F5F7] group-hover:text-accent transition truncate">
                  {portal.name}
                </div>
                <div className="text-[11px] text-faint truncate mt-0.5">{portal.desc}</div>
              </div>
              <ExternalLinkIcon className="w-3.5 h-3.5 text-faint group-hover:text-accent shrink-0 transition" />
            </a>
          ))}
        </div>
      </section>

      {/* Local User Community Note Composer */}
      {addFormOpen && (
        <form
          onSubmit={handleSubmitNote}
          className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-accent/35 shadow-apple dark:shadow-apple-dark p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">
                补充社区线索 / 卡友实测（仅保存在本机浏览器）
              </h2>
              <p className="text-xs text-faint mt-0.5">
                可将你在飞客、值得买或群聊看到的特邀活动、隐藏返现链接记在这里，方便随时对照参与，不会上传服务器。
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddFormOpen(false)}
              aria-label="关闭补充表单"
              className="p-1.5 rounded-[8px] text-muted hover:bg-panel dark:hover:bg-white/10"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-muted">发卡银行</span>
              <select
                value={formBankCode}
                onChange={(e) => setFormBankCode(e.target.value)}
                className="w-full h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              >
                {activeBanks.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name}（{b.tier}）
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted">社区来源</span>
              <select
                value={formPlatform}
                onChange={(e) => setFormPlatform(e.target.value as CommunityPlatform)}
                className="w-full h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              >
                {PLATFORM_LIST.map((p) => (
                  <option key={p} value={p}>
                    {COMMUNITY_PLATFORM_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted">情报类型</span>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as CommunityCategory)}
                className="w-full h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              >
                {CATEGORY_LIST.map((c) => (
                  <option key={c} value={c}>
                    {COMMUNITY_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted">参考截止日期</span>
              <input
                type="date"
                value={formEndDate}
                onChange={(e) => setFormEndDate(e.target.value)}
                className="w-full h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-muted">活动 / 玩法标题 *</span>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="例如：招行特邀消费满2万返188刷卡金"
                className="w-full h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted">社区帖子链接（选填）</span>
              <input
                type="url"
                value={formSourceUrl}
                onChange={(e) => setFormSourceUrl(e.target.value)}
                placeholder="https://www.flyert.com.cn/..."
                className="w-full h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted">适配卡种（逗号分隔，选填）</span>
              <input
                type="text"
                value={formCardProducts}
                onChange={(e) => setFormCardProducts(e.target.value)}
                placeholder="例如：经典白, 百夫长白金卡"
                className="w-full h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted">App 查询 / 报名路径（选填）</span>
              <input
                type="text"
                value={formEntryPath}
                onChange={(e) => setFormEntryPath(e.target.value)}
                placeholder="例如：掌上生活 App -> 我的活动 -> 特邀专区"
                className="w-full h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-muted">玩法简述</span>
              <textarea
                rows={2}
                value={formSummary}
                onChange={(e) => setFormSummary(e.target.value)}
                placeholder="简要记录达标金额、返现/积分收益等要点"
                className="w-full px-3 py-2 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted">卡友实测 / 避坑备注</span>
              <textarea
                rows={2}
                value={formFeedback}
                onChange={(e) => setFormFeedback(e.target.value)}
                placeholder="例如：仅限受邀短信客户、支付宝渠道是否计入等"
                className="w-full px-3 py-2 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted">可见性标签：</span>
              {(['verified_tip', 'targeted_only', 'hot'] as CommunityHeatLevel[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setFormHeat(h)}
                  className={clsx(
                    'px-2.5 py-1 rounded-full text-[11px] font-medium transition',
                    formHeat === h
                      ? 'bg-accent text-white'
                      : 'bg-panel dark:bg-white/10 text-muted hover:text-ink'
                  )}
                >
                  {COMMUNITY_HEAT_LABELS[h]}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAddFormOpen(false)}
                className="h-9 px-3.5 rounded-[10px] bg-panel dark:bg-white/10 text-xs font-medium text-muted"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-[10px] bg-accent text-white text-xs font-medium hover:opacity-90 transition"
              >
                保存到本地参考
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Community Filter Bar */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-faint mr-1">来源：</span>
          <button
            type="button"
            onClick={() => setPlatformFilter('all')}
            className={clsx(
              'h-8 px-3 rounded-full text-xs font-medium transition',
              platformFilter === 'all'
                ? 'bg-ink dark:bg-[#F5F5F7] text-bg dark:text-black'
                : 'bg-panel dark:bg-white/[0.07] text-muted hover:text-ink dark:hover:text-white'
            )}
          >
            全部社区
          </button>
          {PLATFORM_LIST.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatformFilter(p)}
              className={clsx(
                'h-8 px-3 rounded-full text-xs font-medium transition',
                platformFilter === p
                  ? 'bg-accent text-white'
                  : 'bg-panel dark:bg-white/[0.07] text-muted hover:text-ink dark:hover:text-white'
              )}
            >
              {COMMUNITY_PLATFORM_LABELS[p]}
            </button>
          ))}
          {userNotes.length > 0 && (
            <button
              type="button"
              onClick={() => setPlatformFilter('local')}
              className={clsx(
                'h-8 px-3 rounded-full text-xs font-medium transition',
                platformFilter === 'local'
                  ? 'bg-[#7A3EE0] text-white'
                  : 'bg-[#7A3EE0]/12 text-[#7A3EE0] dark:text-[#C59BFF]'
              )}
            >
              我的补充（{userNotes.length}）
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-faint mr-1">类型：</span>
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={clsx(
              'h-7 px-2.5 rounded-[8px] text-xs font-medium transition',
              categoryFilter === 'all'
                ? 'bg-accent/15 text-accent'
                : 'bg-panel dark:bg-white/[0.05] text-muted hover:text-ink dark:hover:text-white'
            )}
          >
            全部类型
          </button>
          {CATEGORY_LIST.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={clsx(
                'h-7 px-2.5 rounded-[8px] text-xs font-medium transition',
                categoryFilter === cat
                  ? 'bg-accent/15 text-accent'
                  : 'bg-panel dark:bg-white/[0.05] text-muted hover:text-ink dark:hover:text-white'
              )}
            >
              {COMMUNITY_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-black/[0.05] dark:border-white/[0.07]">
          <div className="relative flex-1 min-w-[200px]">
            <SearchIcon className="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="搜索飞客/值得买攻略、银行、卡种或关键词"
              className="w-full h-10 sm:h-9 pl-9 pr-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] placeholder:text-faint border border-transparent focus:border-accent/40 focus:outline-none"
            />
          </div>

          <select
            aria-label="按发卡银行筛选社区参考"
            value={bankFilter}
            onChange={(e) => {
              const v = e.target.value;
              setBankFilter(v);
              setCommunityBankCode(v === 'ALL' ? null : v);
            }}
            className="h-10 sm:h-9 px-3 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10"
          >
            <option value="ALL">全部银行（{mergedItems.length}）</option>
            {bankOptions.map(({ code, bank, count }) => (
              <option key={code} value={code}>
                {bank?.short_name ?? code}（{count}）
              </option>
            ))}
          </select>

          {myBankCodes.size > 0 && (
            <button
              type="button"
              onClick={() => setOnlyMyBanks((v) => !v)}
              className={clsx(
                'h-9 px-3 rounded-[10px] text-xs font-medium border transition',
                onlyMyBanks
                  ? 'bg-accent/12 border-accent/40 text-accent'
                  : 'bg-panel dark:bg-white/[0.05] border-transparent text-muted hover:text-ink'
              )}
            >
              仅看我持有的银行（{myBankCodes.size}）
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 text-xs text-muted cursor-pointer select-none px-1">
            <input
              type="checkbox"
              checked={showEnded}
              onChange={(e) => setShowEnded(e.target.checked)}
              className="rounded border-black/20 text-accent focus:ring-accent"
            />
            <span>含已过期</span>
          </label>

          <span className="text-xs text-faint num ml-auto">
            匹配 {filtered.length} 条参考
          </span>
        </div>
      </section>

      {launchNotice && (
        <div className="rounded-[12px] bg-accent/12 text-accent px-4 py-2.5 text-xs font-medium">
          {launchNotice}
        </div>
      )}

      {/* Community Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 p-10 text-center space-y-3">
          <p className="text-sm font-medium text-ink dark:text-[#F5F5F7]">
            当前筛选条件下暂无匹配的社区参考情报
          </p>
          <p className="text-xs text-faint">
            您可以清空筛选条件，或点击「补充社区线索」记录您在飞客/值得买看到的活动。
          </p>
          <button
            type="button"
            onClick={resetLocalFilters}
            className="h-9 px-4 rounded-[10px] bg-accent text-white text-xs font-medium hover:opacity-90 transition"
          >
            重置社区筛选
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const bank = bankMap.get(item.issuer_code);
            return (
              <article
                key={item.id}
                className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top Badges Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <BankBadge name={bank?.short_name ?? item.issuer_name} bank={bank} />
                      <span
                        className={clsx(
                          'text-[11px] font-medium px-2 py-0.5 rounded-full',
                          PLATFORM_STYLE[item.source_platform]
                        )}
                      >
                        {COMMUNITY_PLATFORM_LABELS[item.source_platform]}
                      </span>
                      {item.is_local_user_note && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#7A3EE0]/12 text-[#7A3EE0] dark:text-[#C59BFF]">
                          我的补充
                        </span>
                      )}
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-panel dark:bg-white/[0.08] text-muted">
                        {COMMUNITY_CATEGORY_LABELS[item.category]}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={clsx(
                          'text-[11px] font-medium px-2 py-0.5 rounded-full',
                          HEAT_STYLE[item.heat_level]
                        )}
                      >
                        {COMMUNITY_HEAT_LABELS[item.heat_level]}
                      </span>
                      {item.status === 'ended' && <StatusBadge status={item.status} compact />}
                    </div>
                  </div>

                  {/* Title & Summary */}
                  <div>
                    <h3 className="text-[15px] font-semibold text-ink dark:text-[#F5F5F7] leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] text-muted dark:text-[#A1A1A6] leading-relaxed">
                      {item.summary}
                    </p>
                  </div>

                  {/* Card Products */}
                  {item.card_products.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-faint">相关卡种：</span>
                      {item.card_products.map((cp) => (
                        <span
                          key={cp}
                          className="text-[11px] px-2 py-0.5 rounded-[6px] bg-panel dark:bg-white/[0.06] text-ink dark:text-[#E5E5EA]"
                        >
                          {cp}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Entry Path & Cardholder Feedback */}
                  <div className="rounded-[12px] bg-panel/75 dark:bg-white/[0.04] p-3 space-y-2 text-xs">
                    <div className="flex items-start gap-2">
                      <span className="shrink-0 font-semibold text-ink dark:text-[#F5F5F7]">
                        查询 / 路径：
                      </span>
                      <span className="text-muted dark:text-[#C7C7CC]">{item.entry_path}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <InfoIcon className="w-3.5 h-3.5 text-[#B36B00] dark:text-[#FFB340] shrink-0 mt-0.5" />
                      <span className="text-muted dark:text-[#C7C7CC] leading-relaxed">
                        <strong className="font-medium text-ink dark:text-[#F5F5F7]">
                          卡友反馈 / 避坑：
                        </strong>
                        {item.community_feedback}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Meta + Actions */}
                <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-faint num space-x-2">
                    <span>
                      参考期：{item.start_date} ~ {item.is_long_term ? '长期' : item.end_date}
                    </span>
                    <span>·</span>
                    <span>收录：{item.reported_at}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {bank?.app_scheme && (
                      <button
                        type="button"
                        onClick={() => handleOpenBankApp(item)}
                        className="h-8 px-2.5 rounded-[8px] bg-accent/10 text-accent text-xs font-medium inline-flex items-center gap-1 hover:bg-accent/15 transition"
                      >
                        <SmartphoneIcon className="w-3.5 h-3.5" />
                        <span>去 {bank.app_name ?? bank.short_name}</span>
                      </button>
                    )}

                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-2.5 rounded-[8px] bg-panel dark:bg-white/[0.08] text-xs font-medium text-ink dark:text-[#F5F5F7] inline-flex items-center gap-1 hover:opacity-85 transition"
                    >
                      <span>{COMMUNITY_PLATFORM_LABELS[item.source_platform]}</span>
                      <ExternalLinkIcon className="w-3 h-3" />
                    </a>

                    {item.is_local_user_note && (
                      <button
                        type="button"
                        onClick={() => removeNote(item.id)}
                        title="删除该条本地线索"
                        aria-label="删除该条本地线索"
                        className="h-8 w-8 rounded-[8px] bg-danger/10 text-danger inline-flex items-center justify-center hover:bg-danger/15 transition"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
