import React, { useMemo, useState } from 'react';
import clsx from 'clsx';
import { useCommunityNotes } from '../hooks/useCommunityNotes';
import { useFilters } from '../hooks/useFilters';
import { useMyCards } from '../hooks/useMyCards';
import { launchBankApp } from '../lib/appLauncher';
import { filterCommunityActivities } from '../lib/communityQuery';
import { getEffectiveCardBrands } from '../lib/myCards';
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
  CloseIcon,
  ExternalLinkIcon,
  InfoIcon,
  PlusIcon,
  SmartphoneIcon,
  TrashIcon,
} from './Icons';

interface CommunityViewProps {
  communityActivities: CommunityActivity[];
  banks: Bank[];
  compactMode?: boolean;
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
    desc: '高端卡 / 里程 / 肉测',
    url: 'https://www.flyert.com.cn/',
  },
  {
    platform: 'smzdm',
    name: '什么值得买（SMZDM）',
    desc: '立减金 / 叠券攻略',
    url: 'https://www.smzdm.com/fenlei/xinyongka/',
  },
  {
    platform: '51credit',
    name: '我爱卡社区',
    desc: '特邀 / 批卡 / 卡友讨论',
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

export const CommunityView: React.FC<CommunityViewProps> = ({
  communityActivities,
  banks,
  compactMode = false,
}) => {
  const search = useFilters((s) => s.search);
  const selectedBanks = useFilters((s) => s.banks);
  const resetFilters = useFilters((s) => s.resetFilters);

  const myCards = useMyCards((s) => s.cards);
  const myBankCodes = useMemo(() => new Set(myCards.map((c) => c.bankCode)), [myCards]);
  const myCardBrands = useMemo(
    () => new Set(myCards.flatMap((c) => getEffectiveCardBrands(c))),
    [myCards]
  );

  const userNotes = useCommunityNotes((s) => s.notes);
  const addNote = useCommunityNotes((s) => s.addNote);
  const removeNote = useCommunityNotes((s) => s.removeNote);

  const [platformFilter, setPlatformFilter] = useState<'all' | CommunityPlatform | 'local'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CommunityCategory>('all');
  const [onlyMyBanks, setOnlyMyBanks] = useState(false);
  const [showEnded, setShowEnded] = useState(false);
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  const activeBanks = useMemo(() => banks.filter((b) => b.active), [banks]);
  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const [formBankCode, setFormBankCode] = useState<string>(
    selectedBanks[0] || activeBanks[0]?.code || 'CMB'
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

  const mergedItems = useMemo(
    () => [...userNotes, ...communityActivities],
    [userNotes, communityActivities]
  );

  const filtered = useMemo(
    () =>
      filterCommunityActivities(
        mergedItems,
        {
          search,
          banks: selectedBanks,
          platform: platformFilter,
          category: categoryFilter,
          onlyMyBanks,
          myBankCodes,
          myCards,
          myCardBrands,
          showEnded,
        },
        bankMap
      ),
    [
      mergedItems,
      search,
      selectedBanks,
      platformFilter,
      categoryFilter,
      onlyMyBanks,
      myBankCodes,
      myCards,
      myCardBrands,
      showEnded,
      bankMap,
    ]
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
      setLaunchNotice(
        res.copiedKeyword
          ? `已复制路径“${item.entry_path || item.title}”，正在唤起 ${bank.app_name ?? bank.short_name}`
          : `正在唤起 ${bank.app_name ?? bank.short_name}`
      );
      window.setTimeout(() => setLaunchNotice(null), 3500);
      if (res.status === 'fallback' && bank.official_url) {
        window.open(bank.official_url, '_blank', 'noopener,noreferrer');
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Compact Disclaimer + Community Portal Links + Add Note CTA */}
      {!compactMode && (
        <section className="rounded-[16px] bg-[#FFFBF2] dark:bg-[#231D12] border border-[#B36B00]/20 dark:border-[#FFB340]/25 px-4 py-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-xs text-[#7A4B00] dark:text-[#FFD28A] max-w-3xl leading-relaxed">
              <span className="inline-flex items-center rounded-full bg-warn/25 text-[#8F5500] dark:text-[#FFB340] px-2 py-0.5 text-[11px] font-semibold shrink-0 mt-0.5">
                民间参考
              </span>
              <span>
                本区收录飞客茶馆、什么值得买、我爱卡与卡友实测分享的隐藏玩法、特邀挑战与避坑反馈，<strong>与官方活动独立区分</strong>。特邀活动因人而异，请以银行 App 实际页面为准。
              </span>
            </div>

            <button
              type="button"
              onClick={() => setAddFormOpen((v) => !v)}
              className="h-8 px-3 rounded-[10px] bg-accent text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition shrink-0"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>补充社区线索</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[#8F5500]/80 dark:text-[#FFB340]/80">直达社区：</span>
            {COMMUNITY_PORTALS.map((portal) => (
              <a
                key={portal.platform}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[8px] bg-bg/90 dark:bg-black/35 border border-black/[0.06] dark:border-white/10 text-[11px] font-medium text-ink dark:text-[#F5F5F7] hover:text-accent transition"
              >
                <span>{portal.name}</span>
                <span className="text-faint hidden sm:inline">· {portal.desc}</span>
                <ExternalLinkIcon className="w-3 h-3 text-faint" />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Local User Community Note Composer */}
      {addFormOpen && (
        <form
          onSubmit={handleSubmitNote}
          className="rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-accent/35 shadow-apple dark:shadow-apple-dark p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">
                补充社区线索（仅保存于本机浏览器）
              </h2>
              <p className="text-xs text-faint mt-0.5">
                记录在飞客、值得买或群聊看到的特邀/隐藏活动，随时对照参与。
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
                placeholder="例如：掌上生活 App -> 我的活动"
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
                placeholder="记录达标金额、返现/积分收益等要点"
                className="w-full px-3 py-2 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted">卡友实测 / 避坑备注</span>
              <textarea
                rows={2}
                value={formFeedback}
                onChange={(e) => setFormFeedback(e.target.value)}
                placeholder="例如：仅限受邀短信客户、支付宝是否计入等"
                className="w-full px-3 py-2 rounded-[10px] bg-panel dark:bg-[#2C2C2E] text-ink dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/10"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted">标签：</span>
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
                className="h-8 px-3 rounded-[9px] bg-panel dark:bg-white/10 text-xs font-medium text-muted"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-8 px-3.5 rounded-[9px] bg-accent text-white text-xs font-medium hover:opacity-90 transition"
              >
                保存到本地
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lightweight Community Sub-Filters (Platform + Category) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlatformFilter('all')}
            className={clsx(
              'h-7 px-2.5 rounded-full text-xs font-medium transition',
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
                'h-7 px-2.5 rounded-full text-xs font-medium transition',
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
                'h-7 px-2.5 rounded-full text-xs font-medium transition',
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
          <select
            aria-label="按社区情报类型筛选"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | CommunityCategory)}
            className="h-7 px-2.5 rounded-[8px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 text-xs text-ink dark:text-[#F5F5F7]"
          >
            <option value="all">全部类型</option>
            {CATEGORY_LIST.map((c) => (
              <option key={c} value={c}>
                {COMMUNITY_CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>

          {myBankCodes.size > 0 && (
            <button
              type="button"
              onClick={() => setOnlyMyBanks((v) => !v)}
              className={clsx(
                'h-7 px-2.5 rounded-[8px] text-xs font-medium border transition',
                onlyMyBanks
                  ? 'bg-accent/12 border-accent/40 text-accent'
                  : 'bg-panel dark:bg-white/[0.06] border-transparent text-muted hover:text-ink'
              )}
            >
              仅看适合我持卡
            </button>
          )}

          <label className="inline-flex items-center gap-1 text-xs text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showEnded}
              onChange={(e) => setShowEnded(e.target.checked)}
              className="rounded border-black/20 text-accent focus:ring-accent"
            />
            <span>含过期</span>
          </label>
        </div>
      </div>

      {launchNotice && (
        <div className="rounded-[12px] bg-accent/12 text-accent px-3.5 py-2 text-xs font-medium">
          {launchNotice}
        </div>
      )}

      {/* Community Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-dashed border-black/[0.12] dark:border-white/15 p-8 text-center space-y-2.5">
          <p className="text-sm font-medium text-ink dark:text-[#F5F5F7]">
            当前条件下暂无匹配的社区参考情报
          </p>
          <p className="text-xs text-faint">
            可清空关键词或切换社区来源，也可点击「补充社区线索」自行收藏。
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPlatformFilter('all');
                setCategoryFilter('all');
                setOnlyMyBanks(false);
                resetFilters();
              }}
              className="h-8 px-3.5 rounded-[9px] bg-panel dark:bg-white/10 text-xs font-medium text-ink dark:text-[#F5F5F7]"
            >
              重置筛选
            </button>
            <button
              type="button"
              onClick={() => setAddFormOpen(true)}
              className="h-8 px-3.5 rounded-[9px] bg-accent text-white text-xs font-medium"
            >
              + 补充线索
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filtered.map((item) => {
            const bank = bankMap.get(item.issuer_code);
            return (
              <article
                key={item.id}
                className="rounded-[16px] bg-bg dark:bg-[#1C1C1E] border border-[#B36B00]/18 dark:border-[#FFB340]/20 shadow-apple dark:shadow-apple-dark p-4 sm:p-5 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <BankBadge name={bank?.short_name ?? item.issuer_name} bank={bank} />
                      <span
                        className={clsx(
                          'text-[10px] font-semibold px-2 py-0.5 rounded-full',
                          PLATFORM_STYLE[item.source_platform]
                        )}
                      >
                        {COMMUNITY_PLATFORM_LABELS[item.source_platform]}
                      </span>
                      {item.is_local_user_note && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#7A3EE0]/12 text-[#7A3EE0] dark:text-[#C59BFF]">
                          我的补充
                        </span>
                      )}
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-panel dark:bg-white/[0.08] text-muted">
                        {COMMUNITY_CATEGORY_LABELS[item.category]}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={clsx(
                          'text-[10px] font-medium px-2 py-0.5 rounded-full',
                          HEAT_STYLE[item.heat_level]
                        )}
                      >
                        {COMMUNITY_HEAT_LABELS[item.heat_level]}
                      </span>
                      {item.status === 'ended' && <StatusBadge status={item.status} compact />}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[15px] font-semibold text-ink dark:text-[#F5F5F7] leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted dark:text-[#A1A1A6] leading-relaxed">
                      {item.summary}
                    </p>
                  </div>

                  {item.card_products.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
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

                  <div className="rounded-[10px] bg-panel/75 dark:bg-white/[0.04] p-2.5 space-y-1.5 text-xs">
                    <div>
                      <span className="font-semibold text-ink dark:text-[#F5F5F7]">查询路径：</span>
                      <span className="text-muted dark:text-[#C7C7CC]">{item.entry_path}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <InfoIcon className="w-3.5 h-3.5 text-[#B36B00] dark:text-[#FFB340] shrink-0 mt-0.5" />
                      <span className="text-muted dark:text-[#C7C7CC] leading-relaxed">
                        <strong className="font-medium text-ink dark:text-[#F5F5F7]">
                          实测反馈：
                        </strong>
                        {item.community_feedback}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-black/[0.05] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-faint num">
                    {item.start_date} ~ {item.is_long_term ? '长期' : item.end_date} · 收录 {item.reported_at}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {bank?.app_scheme && (
                      <button
                        type="button"
                        onClick={() => handleOpenBankApp(item)}
                        className="h-7 px-2.5 rounded-[8px] bg-accent/10 text-accent text-[11px] font-medium inline-flex items-center gap-1 hover:bg-accent/15 transition"
                      >
                        <SmartphoneIcon className="w-3 h-3" />
                        <span>去 App</span>
                      </button>
                    )}

                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-7 px-2.5 rounded-[8px] bg-panel dark:bg-white/[0.08] text-[11px] font-medium text-ink dark:text-[#F5F5F7] inline-flex items-center gap-1 hover:opacity-85 transition"
                    >
                      <span>{COMMUNITY_PLATFORM_LABELS[item.source_platform]}</span>
                      <ExternalLinkIcon className="w-3 h-3" />
                    </a>

                    {item.is_local_user_note && (
                      <button
                        type="button"
                        onClick={() => removeNote(item.id)}
                        title="删除本地线索"
                        aria-label="删除本地线索"
                        className="h-7 w-7 rounded-[8px] bg-danger/10 text-danger inline-flex items-center justify-center hover:bg-danger/15 transition"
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
