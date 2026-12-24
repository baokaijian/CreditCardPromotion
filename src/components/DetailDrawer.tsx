import React, { useEffect, useRef, useState } from 'react';
import { loadActivityDetail } from '../hooks/useData';
import { useFilters } from '../hooks/useFilters';
import { formatAreaLabel } from '../lib/scope';
import { SCORE_WEIGHT_BREAKDOWN } from '../lib/score';
import {
  ACTIVITY_TYPE_LABELS,
  Activity,
  BENEFIT_TYPE_LABELS,
  Bank,
  CAP_PERIOD_LABELS,
  CHANNEL_LABELS,
} from '../types/activity';
import { BankBadge, CardBrandBadge, ConfidenceBadge, NewBadge, StatusBadge } from './Badges';
import { ChevronDownIcon, CloseIcon, CreditCardIcon, ExternalLinkIcon, InfoIcon } from './Icons';

interface DetailDrawerProps {
  banks: Bank[];
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({ banks }) => {
  const selected = useFilters((s) => s.selectedActivity);
  const closeDetail = useFilters((s) => s.closeDetail);

  const [detail, setDetail] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [scoreHelpOpen, setScoreHelpOpen] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) {
      setDetail(null);
      setSnapshotOpen(false);
      setScoreHelpOpen(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setSnapshotOpen(false);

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

  if (!selected) return null;

  const bank = banks.find((b) => b.code === selected.issuer_code);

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
        className="fixed inset-0 bg-black/35 transition-opacity"
        onClick={closeDetail}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="活动详情"
        className="relative z-10 w-full sm:w-[480px] max-w-full h-full bg-bg dark:bg-[#1C1C1E] border-l border-black/[0.08] dark:border-white/12 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/10 flex items-start justify-between gap-4">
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
            <h2 className="mt-2 text-lg font-semibold text-ink dark:text-[#F5F5F7] leading-snug">
              {detail?.title ?? '正在加载活动详情...'}
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeDetail}
            aria-label="关闭详情抽屉"
            className="p-2 rounded-full bg-panel dark:bg-white/10 text-muted hover:text-ink dark:hover:text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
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

          {detail && !loading && (
            <>
              {/* Summary & Period */}
              <div className="space-y-2">
                <p className="text-sm text-ink dark:text-[#F5F5F7] leading-relaxed">{detail.summary}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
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

              {/* Card Products & Card Networks Compatibility Highlight Card */}
              <section
                aria-label="适配银行卡种类与卡组织"
                className="rounded-[16px] bg-bg dark:bg-[#242426] border border-accent/25 dark:border-accent/35 p-4 space-y-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-[9px] bg-accent/12 text-accent flex items-center justify-center shrink-0">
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
                      ? '指定卡种 / 主题卡适配'
                      : '通用信用卡适配'}
                  </span>
                </div>

                {/* Card Organizations */}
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

                {/* Card Products */}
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
              </section>

              {/* Benefit Card */}
              <section className="rounded-[16px] bg-panel dark:bg-black/40 p-4 space-y-3 border border-black/[0.05] dark:border-white/10">
                <div className="flex items-center justify-between">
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
                  <h3 className="text-xs font-semibold text-muted mb-2.5">参与路径</h3>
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
                <h3 className="text-xs font-semibold text-muted mb-2">数据来源与追溯</h3>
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

              {/* Raw Text Snapshot (Collapsible) */}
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
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-black/[0.06] dark:border-white/10 bg-panel/50 dark:bg-black/40 text-[11px] text-faint flex flex-wrap items-center justify-between gap-2">
          <span className="num">
            {detail
              ? `更新于 ${detail.updated_at.slice(0, 10)} · v${detail.version}${
                  detail.confidence.verified_at ? ` · 复核 ${detail.confidence.verified_at}` : ''
                }`
              : '—'}
          </span>
          <span>活动以银行官方公告为准</span>
        </div>
      </aside>
    </div>
  );
};
