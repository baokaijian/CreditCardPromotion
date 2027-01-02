import React, { useEffect, useMemo, useRef, useState } from 'react';
import { loadActivityDetail } from '../hooks/useData';
import { useFilters } from '../hooks/useFilters';
import { useMyCards } from '../hooks/useMyCards';
import {
  buildAppLaunchInfo,
  copyKeywordToClipboard,
  isMobileBrowser,
  launchBankApp,
} from '../lib/appLauncher';
import { matchActivityToCards } from '../lib/myCards';
import { formatAreaLabel } from '../lib/scope';
import { SCORE_WEIGHT_BREAKDOWN } from '../lib/score';
import {
  ACTIVITY_TYPE_LABELS,
  Activity,
  BENEFIT_TYPE_LABELS,
  Bank,
  CAP_PERIOD_LABELS,
  CHANNEL_LABELS,
  USER_CARD_LEVEL_LABELS,
} from '../types/activity';
import { BankBadge, CardBrandBadge, ConfidenceBadge, NewBadge, StatusBadge } from './Badges';
import {
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  CopyIcon,
  CreditCardIcon,
  ExternalLinkIcon,
  InfoIcon,
  SmartphoneIcon,
} from './Icons';

interface DetailDrawerProps {
  banks: Bank[];
}

type LaunchFeedback =
  | { state: 'idle' }
  | { state: 'launching'; targetName: string; copied: boolean }
  | { state: 'launched'; targetName: string; copied: boolean }
  | { state: 'fallback'; targetName: string; copied: boolean };

export const DetailDrawer: React.FC<DetailDrawerProps> = ({ banks }) => {
  const selected = useFilters((s) => s.selectedActivity);
  const closeDetail = useFilters((s) => s.closeDetail);
  const myCards = useMyCards((s) => s.cards);
  const setWalletOpen = useMyCards((s) => s.setWalletOpen);

  const [detail, setDetail] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [scoreHelpOpen, setScoreHelpOpen] = useState(false);
  const [launchFeedback, setLaunchFeedback] = useState<LaunchFeedback>({ state: 'idle' });
  const [keywordCopied, setKeywordCopied] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) {
      setDetail(null);
      setSnapshotOpen(false);
      setScoreHelpOpen(false);
      setLaunchFeedback({ state: 'idle' });
      setKeywordCopied(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setSnapshotOpen(false);
    setLaunchFeedback({ state: 'idle' });
    setKeywordCopied(false);

    loadActivityDetail(selected.issuer_code, selected.id)
      .then((res) => {
        if (cancelled) return;
        if (!res) {
          setError('未在对应银行数据分片中找到该活动记录。');
        } else {
          setDetail(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '加载活动详情失败');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selected]);

  // ESC close + focus management + focus trap
  useEffect(() => {
    if (!selected) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDetail();
        return;
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const origOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = origOverflow;
      prevFocus?.focus();
    };
  }, [selected, closeDetail]);

  const bank = useMemo(
    () => (selected ? banks.find((b) => b.code === selected.issuer_code) : undefined),
    [banks, selected]
  );

  const launchInfo = useMemo(
    () => (detail ? buildAppLaunchInfo(detail, bank) : null),
    [detail, bank]
  );

  const myCardMatch = useMemo(
    () => (detail && myCards.length > 0 ? matchActivityToCards(detail, myCards) : null),
    [detail, myCards]
  );

  if (!selected) return null;

  const isMobile = isMobileBrowser();

  const handleLaunchApp = async (scheme: string | null, targetName: string) => {
    if (!launchInfo) return;
    if (!scheme) {
      if (launchInfo.webUrl) {
        window.open(launchInfo.webUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    setLaunchFeedback({ state: 'launching', targetName, copied: false });
    await launchBankApp(scheme, launchInfo.registerKeyword, (res) => {
      setLaunchFeedback({
        state: res.status === 'launched' ? 'launched' : 'fallback',
        targetName,
        copied: res.copiedKeyword,
      });
    });
  };

  const handleCopyKeyword = async () => {
    if (!launchInfo) return;
    const ok = await copyKeywordToClipboard(launchInfo.registerKeyword);
    if (ok) {
      setKeywordCopied(true);
      window.setTimeout(() => setKeywordCopied(false), 2000);
    }
  };

  const renderBenefitMetrics = (a: Activity) => {
    const b = a.benefit;
    const rows: Array<{ label: string; value: string }> = [
      { label: '权益形式', value: BENEFIT_TYPE_LABELS[b.type] },
    ];
    if (b.cashback_rate != null) rows.push({ label: '返现比例', value: `${b.cashback_rate}%` });
    if (b.discount_rate != null) rows.push({ label: '折扣力度', value: `${(b.discount_rate * 10).toFixed(1)} 折` });
    if (b.cap_amount != null) {
      const period = b.cap_period ? CAP_PERIOD_LABELS[b.cap_period] ?? '' : '';
      rows.push({ label: '封顶额度', value: `${period}最高 ${b.cap_amount} 元` });
    }
    if (b.threshold_amount != null) {
      rows.push({
        label: '消费门槛',
        value: b.threshold_amount === 0 ? '无消费门槛' : `满 ${b.threshold_amount} 元`,
      });
    }
    if (b.points_multiplier != null) rows.push({ label: '积分倍率', value: `${b.points_multiplier} 倍` });
    if (b.installment_fee_rate != null) {
      rows.push({ label: '分期费率', value: `约 ${(b.installment_fee_rate * 100).toFixed(2)}% / 期` });
    }
    if (b.gift_value_est != null) {
      rows.push({ label: '礼品估值（估算）', value: `约 ${b.gift_value_est} 元` });
    }
    return rows;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 transition-opacity"
        onClick={closeDetail}
        aria-hidden="true"
      />

      {/* Drawer Panel: Full dynamic-viewport sheet on iPhone, 480px slide-over on iPhone Duo unfolded / tablet / desktop */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="活动详情"
        className="relative z-10 w-full sm:w-[480px] max-w-full h-dvh-full bg-bg dark:bg-[#1C1C1E] sm:border-l border-black/[0.08] dark:border-white/12 shadow-2xl flex flex-col"
      >
        {/* Header with iOS Top Safe Area */}
        <div className="safe-pt border-b border-black/[0.06] dark:border-white/10">
          <div className="px-5 sm:px-6 py-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <BankBadge
                  name={detail?.issuer_name ?? selected.issuer_code}
                  tier={detail?.issuer_tier}
                  bank={bank}
                  showTier
                />
                {detail && <StatusBadge status={detail.status} compact />}
                {detail?.is_new && <NewBadge />}
                {detail && <ConfidenceBadge level={detail.confidence.level} />}
              </div>
              <h2 className="mt-2 text-[17px] sm:text-lg font-semibold text-ink dark:text-[#F5F5F7] leading-snug">
                {detail?.title ?? '正在加载活动详情...'}
              </h2>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeDetail}
              aria-label="关闭详情抽屉"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-panel dark:bg-white/10 text-muted hover:text-ink dark:hover:text-white flex items-center justify-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-5">
          {loading && (
            <div className="space-y-4 animate-pulse">
              <div className="h-16 rounded-[14px] bg-panel dark:bg-white/5" />
              <div className="h-32 rounded-[14px] bg-panel dark:bg-white/5" />
              <div className="h-24 rounded-[14px] bg-panel dark:bg-white/5" />
            </div>
          )}

          {error && (
            <div className="rounded-[14px] bg-danger/10 text-danger p-4 text-sm">{error}</div>
          )}

          {detail && launchInfo && !loading && (
            <>
              {/* Summary & Type Tags */}
              <div className="space-y-2">
                <p className="text-sm text-ink dark:text-[#F5F5F7] leading-relaxed">{detail.summary}</p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {detail.activity_types.map((t) => (
                    <span
                      key={t}
                      className="text-[11px] px-2.5 py-0.5 rounded-full bg-panel dark:bg-white/10 text-muted dark:text-[#A1A1A6]"
                    >
                      {ACTIVITY_TYPE_LABELS[t] ?? t}
                    </span>
                  ))}
                  {detail.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] px-2.5 py-0.5 rounded-full border border-black/[0.08] dark:border-white/10 text-faint"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Direct Bank App Launch & Registration Card */}
              <section
                aria-label="直达银行 App 报名参与"
                className="rounded-[16px] bg-accent/[0.07] dark:bg-accent/[0.14] border border-accent/25 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-[10px] bg-accent text-white flex items-center justify-center shrink-0">
                      <SmartphoneIcon className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-[13px] font-semibold text-ink dark:text-[#F5F5F7]">
                        直达 {launchInfo.appName} 报名参与
                      </h3>
                      <p className="text-[11px] text-muted dark:text-[#A1A1A6]">
                        唤起 App 时自动复制活动关键词，便于直达报名页
                      </p>
                    </div>
                  </div>
                </div>

                {/* Registration Keyword Copy Pill */}
                <div className="flex items-center justify-between gap-2 rounded-[10px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 px-3 py-2">
                  <div className="min-w-0 text-xs">
                    <span className="text-faint">App 内报名搜索词：</span>
                    <strong className="text-ink dark:text-[#F5F5F7] font-semibold">
                      {launchInfo.registerKeyword}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyKeyword}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-panel dark:bg-white/10 text-[11px] font-medium text-ink dark:text-[#F5F5F7] hover:opacity-80"
                  >
                    {keywordCopied ? (
                      <>
                        <CheckIcon className="w-3 h-3 text-ok" />
                        <span className="text-ok">已复制</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="w-3 h-3 text-muted" />
                        <span>复制</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Launch Feedback & Graceful Fallback */}
                {launchFeedback.state !== 'idle' && (
                  <div
                    role="status"
                    className="rounded-[10px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 p-3 text-xs space-y-2"
                  >
                    {launchFeedback.state === 'launching' && (
                      <p className="text-ink dark:text-[#F5F5F7]">
                        正在唤起 <strong>{launchFeedback.targetName}</strong>…
                        {launchFeedback.copied ? `（已复制关键词“${launchInfo.registerKeyword}”）` : ''}
                      </p>
                    )}
                    {launchFeedback.state === 'launched' && (
                      <p className="text-[#167934] dark:text-[#5EE07F]">
                        已尝试跳转至 <strong>{launchFeedback.targetName}</strong>，进入后粘贴“
                        {launchInfo.registerKeyword}”即可快速定位活动报名页。
                      </p>
                    )}
                    {launchFeedback.state === 'fallback' && (
                      <>
                        <p className="text-muted dark:text-[#A1A1A6]">
                          {isMobile
                            ? `未检测到本地已安装 ${launchFeedback.targetName} 或系统限制了自动跳转；已为您复制搜索词“${launchInfo.registerKeyword}”，可改用下方方式进入：`
                            : `当前为桌面端浏览器，使用 iPhone 访问可直接唤起 ${launchFeedback.targetName}；您现在可以打开官方网页或扫码/下载 App：`}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {launchInfo.webUrl && (
                            <a
                              href={launchInfo.webUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-accent text-white font-medium"
                            >
                              <span>打开官方活动页</span>
                              <ExternalLinkIcon className="w-3 h-3" />
                            </a>
                          )}
                          {launchInfo.fallbackScheme && (
                            <button
                              type="button"
                              onClick={() =>
                                handleLaunchApp(launchInfo.fallbackScheme, `${detail.issuer_name}备用客户端`)
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-panel dark:bg-white/10 text-ink dark:text-[#F5F5F7] font-medium"
                            >
                              尝试备用客户端
                            </button>
                          )}
                          {launchInfo.appStoreUrl && (
                            <a
                              href={launchInfo.appStoreUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-panel dark:bg-white/10 text-ink dark:text-[#F5F5F7] font-medium"
                            >
                              App Store 下载
                            </a>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </section>

              {/* Card Products & Card Networks Compatibility Highlight Card */}
              <section
                aria-label="适配银行卡种类与卡组织"
                className="rounded-[16px] bg-bg dark:bg-[#242426] border border-black/[0.08] dark:border-white/12 p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-[9px] bg-panel dark:bg-white/10 text-ink dark:text-[#F5F5F7] flex items-center justify-center shrink-0">
                      <CreditCardIcon className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-xs font-semibold text-ink dark:text-[#F5F5F7]">
                        适配银行卡种类与卡组织
                      </h3>
                      <p className="text-[11px] text-faint">参与前请核对卡面标识与卡片类型</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-panel dark:bg-white/10 text-muted shrink-0">
                    {detail.card_products.length > 0 &&
                    !detail.card_products.every((c) => c.includes('个人信用卡') || c.includes('全币种/标准'))
                      ? '指定卡种适配'
                      : '通用卡适配'}
                  </span>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-muted mb-1.5">适配卡组织</div>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.card_brands.length > 0 ? (
                      detail.card_brands.map((brand) => (
                        <CardBrandBadge key={brand} brand={brand} />
                      ))
                    ) : (
                      <span className="text-xs text-muted px-2.5 py-1 rounded-full bg-panel dark:bg-white/10">
                        不限卡组织（详见官方公告）
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-muted mb-1.5">适配银行卡种类 / 产品</div>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.card_products.length > 0 ? (
                      detail.card_products.map((product) => (
                        <span
                          key={product}
                          className="inline-flex items-center rounded-[8px] bg-panel dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/10 px-2.5 py-1 text-xs font-medium text-ink dark:text-[#F5F5F7]"
                        >
                          {product}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted">不限卡种（本行个人信用卡通用）</span>
                    )}
                  </div>
                </div>

                {myCardMatch?.matched ? (
                  <div className="rounded-[10px] bg-ok/12 text-[#167934] dark:text-[#5EE07F] px-3 py-2 text-xs flex items-start gap-2">
                    <CheckIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      已匹配您的持卡：
                      <strong>
                        {myCardMatch.matchedCards
                          .map((c) => c.cardName || USER_CARD_LEVEL_LABELS[c.cardLevel])
                          .join(' / ')}
                      </strong>
                      {myCardMatch.reasons[0] ? `（${myCardMatch.reasons[0]}）` : ''}
                    </span>
                  </div>
                ) : myCards.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      closeDetail();
                      setWalletOpen(true);
                    }}
                    className="w-full text-left rounded-[10px] bg-panel dark:bg-white/5 hover:bg-accent/10 px-3 py-2 text-xs text-accent font-medium transition"
                  >
                    添加我的银行卡清单，自动筛选适配我持卡的活动 →
                  </button>
                ) : null}
              </section>

              {/* Benefit Card */}
              <section className="rounded-[16px] bg-panel dark:bg-black/40 p-4 space-y-3 border border-black/[0.05] dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-muted uppercase tracking-wide">权益参数</h3>
                  <button
                    type="button"
                    onClick={() => setScoreHelpOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                  >
                    <span className="num font-semibold">
                      权益分（估算）：{detail.benefit.benefit_score ?? '非数值权益'}
                    </span>
                    <InfoIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                {scoreHelpOpen && (
                  <div className="rounded-[10px] bg-bg dark:bg-[#1C1C1E] p-3 text-[11px] text-muted space-y-1 border border-black/[0.06] dark:border-white/10">
                    <div className="font-medium text-ink dark:text-[#F5F5F7]">权益力度分权重说明（仅用于横向排序）</div>
                    {SCORE_WEIGHT_BREAKDOWN.map((w) => (
                      <div key={w.label} className="flex justify-between gap-2">
                        <span>{w.label}（{w.desc}）</span>
                        <span className="num font-medium text-ink dark:text-[#F5F5F7] shrink-0">{w.weight} 分</span>
                      </div>
                    ))}
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px]">
                  {renderBenefitMetrics(detail).map((row) => (
                    <div key={row.label}>
                      <dt className="text-[11px] text-faint">{row.label}</dt>
                      <dd className="num font-medium text-ink dark:text-[#F5F5F7] mt-0.5">{row.value}</dd>
                    </div>
                  ))}
                  <div>
                    <dt className="text-[11px] text-faint">活动周期</dt>
                    <dd className="num font-medium text-ink dark:text-[#F5F5F7] mt-0.5">
                      {detail.start_date} ~ {detail.is_long_term ? '长期有效' : detail.end_date}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-faint">适用地区</dt>
                    <dd className="font-medium text-ink dark:text-[#F5F5F7] mt-0.5">
                      {formatAreaLabel(detail)}
                    </dd>
                  </div>
                </dl>

                <p className="text-[11px] text-faint pt-2 border-t border-black/[0.06] dark:border-white/10">
                  注：所有金额、返现比例、费率及名额限制均以银行官方公告为准。
                </p>
              </section>

              {/* Participation Steps */}
              {detail.participate_steps.length > 0 && (
                <section>
                  <h3 className="text-xs font-semibold text-muted mb-2.5">报名与参与路径</h3>
                  <ol className="space-y-2">
                    {detail.participate_steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-[13px] text-ink dark:text-[#F5F5F7]">
                        <span className="num w-5 h-5 rounded-full bg-panel dark:bg-white/10 text-[11px] font-semibold text-muted flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {/* Limit Note */}
              {detail.limit_note && (
                <section>
                  <h3 className="text-xs font-semibold text-muted mb-1.5">名额与频次限制</h3>
                  <p className="text-[13px] text-muted dark:text-[#A1A1A6] leading-relaxed">
                    {detail.limit_note}
                  </p>
                </section>
              )}

              {/* Audience & Channels */}
              <section className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <h3 className="font-semibold text-muted mb-1.5">目标客群</h3>
                  <p className="text-ink dark:text-[#F5F5F7]">
                    {detail.target_audience.length > 0 ? detail.target_audience.join('、') : '全部持卡人'}
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-muted mb-1.5">发布 / 参与渠道</h3>
                  <p className="text-ink dark:text-[#F5F5F7]">
                    {detail.channel.map((c) => CHANNEL_LABELS[c] ?? c).join('、')}
                  </p>
                </div>
              </section>

              {/* Sources */}
              <section>
                <h3 className="text-xs font-semibold text-muted mb-2">官方来源与追溯</h3>
                <div className="space-y-2">
                  {detail.sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-[12px] bg-panel dark:bg-white/5 px-3.5 py-2.5 text-xs hover:bg-black/[0.06] dark:hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-ink dark:text-[#F5F5F7] flex items-center gap-1.5">
                          <span>{src.name}</span>
                          {src.is_primary && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/12 text-accent">
                              主来源
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-faint truncate mt-0.5">
                          发布/抓取：{src.published_at} · {src.url}
                        </div>
                      </div>
                      <ExternalLinkIcon className="w-4 h-4 text-muted shrink-0" />
                    </a>
                  ))}
                </div>
              </section>

              {/* Raw Text Snapshot */}
              {detail.raw_text && (
                <section className="rounded-[14px] border border-black/[0.06] dark:border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSnapshotOpen((v) => !v)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-muted hover:text-ink dark:hover:text-[#F5F5F7] bg-panel/60 dark:bg-white/[0.03]"
                  >
                    <span>原文摘录快照（用于留存核验）</span>
                    <ChevronDownIcon className={`w-3.5 h-3.5 transition-transform ${snapshotOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {snapshotOpen && (
                    <div className="p-3.5 text-xs text-muted dark:text-[#A1A1A6] leading-relaxed whitespace-pre-wrap bg-bg dark:bg-black/30">
                      {detail.raw_text}
                    </div>
                  )}
                </section>
              )}

              {/* Metadata line */}
              <div className="pt-1 text-[11px] text-faint flex flex-wrap items-center justify-between gap-2 num">
                <span>
                  更新于 {detail.updated_at.slice(0, 10)} · v{detail.version}
                  {detail.confidence.verified_at ? ` · 复核 ${detail.confidence.verified_at}` : ''}
                </span>
                <span>活动以银行官方公告为准</span>
              </div>
            </>
          )}
        </div>

        {/* Sticky Bottom App-Launch Action Bar (iOS Home Indicator Safe Area) */}
        {detail && launchInfo && !loading && (
          <div className="px-5 sm:px-6 pt-3 safe-pb border-t border-black/[0.08] dark:border-white/12 bg-bg/95 dark:bg-[#1C1C1E]/95 space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleLaunchApp(launchInfo.primaryScheme, launchInfo.appName)}
                className="flex-1 min-h-[44px] px-4 rounded-[12px] bg-accent text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <SmartphoneIcon className="w-4 h-4 shrink-0" />
                <span className="truncate">唤起 {launchInfo.appName} 去报名</span>
              </button>

              {launchInfo.unionpayScheme && (
                <button
                  type="button"
                  onClick={() => handleLaunchApp(launchInfo.unionpayScheme, '云闪付 App')}
                  className="min-h-[44px] px-3 rounded-[12px] bg-panel dark:bg-white/10 text-ink dark:text-[#F5F5F7] text-xs font-semibold hover:opacity-85 transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  云闪付
                </button>
              )}

              {launchInfo.webUrl && (
                <a
                  href={launchInfo.webUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="在浏览器打开官方活动页面"
                  aria-label="在浏览器打开官方活动页面"
                  className="min-h-[44px] px-3 rounded-[12px] bg-panel dark:bg-white/10 text-ink dark:text-[#F5F5F7] text-xs font-medium inline-flex items-center justify-center gap-1 hover:opacity-85 transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>官网</span>
                  <ExternalLinkIcon className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
