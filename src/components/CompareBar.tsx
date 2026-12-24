import React, { useMemo } from 'react';
import clsx from 'clsx';
import { useFilters } from '../hooks/useFilters';
import { formatAreaLabel } from '../lib/scope';
import {
  ActivityIndexItem,
  BENEFIT_TYPE_LABELS,
  Bank,
  CAP_PERIOD_LABELS,
} from '../types/activity';
import { BankBadge, CardBrandBadge } from './Badges';
import { CloseIcon } from './Icons';

interface CompareBarProps {
  allActivities: ActivityIndexItem[];
  banks: Bank[];
}

export const CompareBar: React.FC<CompareBarProps> = ({ allActivities, banks }) => {
  const compareIds = useFilters((s) => s.compareIds);
  const compareOpen = useFilters((s) => s.compareOpen);
  const compareLimitNotice = useFilters((s) => s.compareLimitNotice);
  const toggleCompare = useFilters((s) => s.toggleCompare);
  const clearCompare = useFilters((s) => s.clearCompare);
  const setCompareOpen = useFilters((s) => s.setCompareOpen);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);
  const selectedItems = useMemo(
    () =>
      compareIds
        .map((id) => allActivities.find((a) => a.id === id))
        .filter((x): x is ActivityIndexItem => Boolean(x)),
    [compareIds, allActivities]
  );

  // Determine best values for highlighting
  const maxScore = useMemo(() => {
    const vals = selectedItems
      .map((i) => i.benefit.benefit_score)
      .filter((v): v is number => v != null);
    return vals.length > 1 ? Math.max(...vals) : null;
  }, [selectedItems]);

  const maxCap = useMemo(() => {
    const vals = selectedItems
      .map((i) => i.benefit.cap_amount)
      .filter((v): v is number => v != null);
    return vals.length > 1 ? Math.max(...vals) : null;
  }, [selectedItems]);

  const maxRate = useMemo(() => {
    const vals = selectedItems
      .map((i) =>
        i.benefit.cashback_rate != null
          ? i.benefit.cashback_rate
          : i.benefit.discount_rate != null
            ? (1 - i.benefit.discount_rate) * 100
            : null
      )
      .filter((v): v is number => v != null);
    return vals.length > 1 ? Math.max(...vals) : null;
  }, [selectedItems]);

  const minThreshold = useMemo(() => {
    const vals = selectedItems
      .map((i) => i.benefit.threshold_amount)
      .filter((v): v is number => v != null);
    return vals.length > 1 ? Math.min(...vals) : null;
  }, [selectedItems]);

  if (selectedItems.length === 0 && !compareLimitNotice) return null;

  return (
    <>
      {/* Toast for >3 limit */}
      {compareLimitNotice && (
        <div
          role="alert"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-full bg-ink text-white dark:bg-[#F5F5F7] dark:text-black px-4 py-2 text-xs font-medium shadow-lg"
        >
          {compareLimitNotice}
        </div>
      )}

      {/* Floating Bottom Compare Bar (iOS Home Indicator Safe Area) */}
      {selectedItems.length > 0 && (
        <div className="fixed bottom-0 sm:bottom-5 left-0 sm:left-1/2 sm:-translate-x-1/2 w-full sm:w-auto sm:max-w-[760px] z-40 px-3 sm:px-0 safe-pb sm:pb-0">
          <div className="rounded-[16px] bg-ink text-white dark:bg-[#242426] border border-white/10 shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="text-xs text-white/70 whitespace-nowrap num">
                已选对比 {selectedItems.length} / 3
              </span>
              {selectedItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-white/12 text-xs max-w-[180px]"
                >
                  <span className="truncate">{item.title}</span>
                  <button
                    type="button"
                    onClick={() => toggleCompare(item.id)}
                    aria-label={`取消对比 ${item.title}`}
                    className="p-0.5 hover:bg-white/20 rounded-full"
                  >
                    <CloseIcon className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <button
                type="button"
                onClick={clearCompare}
                className="text-xs text-white/70 hover:text-white px-2 py-1"
              >
                清空
              </button>
              <button
                type="button"
                disabled={selectedItems.length < 2}
                onClick={() => setCompareOpen(true)}
                className="h-8 px-3.5 rounded-[10px] bg-accent text-white text-xs font-medium disabled:opacity-40 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {selectedItems.length < 2 ? '至少选 2 条' : '开始对比'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Comparison Modal */}
      {compareOpen && selectedItems.length >= 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setCompareOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="活动横向对比"
            className="relative z-10 w-full max-w-4xl max-h-[88dvh] overflow-y-auto overscroll-contain rounded-[20px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 shadow-2xl p-5 sm:p-6 safe-pb"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-black/[0.06] dark:border-white/10">
              <div>
                <h2 className="text-base font-semibold text-ink dark:text-[#F5F5F7]">
                  活动权益横向对比（{selectedItems.length} 条）
                </h2>
                <p className="text-xs text-faint mt-0.5">
                  绿色加粗标识当前维度相对最优项；所有金额与费率以银行官方公告为准。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="关闭对比窗口"
                className="p-2 rounded-full bg-panel dark:bg-white/10 text-muted hover:text-ink dark:hover:text-white"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/10">
                    <th className="py-3 pr-4 text-xs font-semibold text-faint w-28">对比项</th>
                    {selectedItems.map((item) => (
                      <th key={item.id} className="py-3 px-3 align-top min-w-[180px]">
                        <BankBadge name={item.issuer_name} bank={bankMap.get(item.issuer_code)} />
                        <div className="mt-1.5 font-semibold text-ink dark:text-[#F5F5F7] leading-snug">
                          {item.title}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                  {/* 1. 权益形式 */}
                  <tr>
                    <td className="py-3 pr-4 text-xs text-muted font-medium">权益形式</td>
                    {selectedItems.map((item) => (
                      <td key={item.id} className="py-3 px-3">
                        {BENEFIT_TYPE_LABELS[item.benefit.type]}
                      </td>
                    ))}
                  </tr>

                  {/* 2. 返现/折扣力度 */}
                  <tr>
                    <td className="py-3 pr-4 text-xs text-muted font-medium">返现 / 折扣</td>
                    {selectedItems.map((item) => {
                      const b = item.benefit;
                      const effRate =
                        b.cashback_rate != null
                          ? b.cashback_rate
                          : b.discount_rate != null
                            ? (1 - b.discount_rate) * 100
                            : null;
                      const isBest = maxRate != null && effRate === maxRate;
                      let text = '—';
                      if (b.cashback_rate != null) text = `返现 ${b.cashback_rate}%`;
                      else if (b.discount_rate != null) text = `${(b.discount_rate * 10).toFixed(1)} 折`;
                      else if (b.points_multiplier != null) text = `${b.points_multiplier} 倍积分`;
                      else if (b.installment_fee_rate != null)
                        text = `期费率 ${(b.installment_fee_rate * 100).toFixed(2)}%`;
                      else if (b.gift_value_est != null) text = `估值约 ${b.gift_value_est} 元`;

                      return (
                        <td key={item.id} className="py-3 px-3 num">
                          <span
                            className={clsx(
                              isBest &&
                                'inline-block px-2 py-0.5 rounded-md bg-ok/15 text-[#167934] dark:text-[#5EE07F] font-semibold'
                            )}
                          >
                            {text}
                          </span>
                        </td>
                      );
                    })}
                  </tr>

                  {/* 3. 封顶额度 */}
                  <tr>
                    <td className="py-3 pr-4 text-xs text-muted font-medium">封顶额度</td>
                    {selectedItems.map((item) => {
                      const cap = item.benefit.cap_amount;
                      const period = item.benefit.cap_period
                        ? CAP_PERIOD_LABELS[item.benefit.cap_period] ?? ''
                        : '';
                      const isBest = maxCap != null && cap === maxCap;
                      return (
                        <td key={item.id} className="py-3 px-3 num">
                          <span
                            className={clsx(
                              isBest &&
                                'inline-block px-2 py-0.5 rounded-md bg-ok/15 text-[#167934] dark:text-[#5EE07F] font-semibold'
                            )}
                          >
                            {cap != null ? `${period} ${cap} 元` : '—'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>

                  {/* 4. 参与门槛 */}
                  <tr>
                    <td className="py-3 pr-4 text-xs text-muted font-medium">参与门槛</td>
                    {selectedItems.map((item) => {
                      const th = item.benefit.threshold_amount;
                      const isBest = minThreshold != null && th === minThreshold;
                      const text = th == null ? '见细则' : th === 0 ? '无门槛' : `满 ${th} 元`;
                      return (
                        <td key={item.id} className="py-3 px-3 num">
                          <span
                            className={clsx(
                              isBest &&
                                'inline-block px-2 py-0.5 rounded-md bg-ok/15 text-[#167934] dark:text-[#5EE07F] font-semibold'
                            )}
                          >
                            {text}
                          </span>
                        </td>
                      );
                    })}
                  </tr>

                  {/* 5. 活动周期 */}
                  <tr>
                    <td className="py-3 pr-4 text-xs text-muted font-medium">活动周期</td>
                    {selectedItems.map((item) => (
                      <td key={item.id} className="py-3 px-3 num text-xs">
                        {item.start_date} ~ {item.is_long_term ? '长期有效' : item.end_date}
                      </td>
                    ))}
                  </tr>

                  {/* 6. 适用卡种与卡组织 */}
                  <tr>
                    <td className="py-3 pr-4 text-xs text-muted font-medium">适用卡种 / 卡组织</td>
                    {selectedItems.map((item) => (
                      <td key={item.id} className="py-3 px-3 text-xs space-y-1.5">
                        <div>{item.card_products.join('、') || '不限'}</div>
                        <div className="flex flex-wrap gap-1">
                          {item.card_brands.map((b) => (
                            <CardBrandBadge key={b} brand={b} compact />
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>

                  {/* 7. 适用地区 */}
                  <tr>
                    <td className="py-3 pr-4 text-xs text-muted font-medium">适用地区</td>
                    {selectedItems.map((item) => (
                      <td key={item.id} className="py-3 px-3 text-xs">
                        {formatAreaLabel(item)}
                      </td>
                    ))}
                  </tr>

                  {/* 8. 权益分（估算） */}
                  <tr>
                    <td className="py-3 pr-4 text-xs text-muted font-medium">权益分（估算）</td>
                    {selectedItems.map((item) => {
                      const sc = item.benefit.benefit_score;
                      const isBest = maxScore != null && sc === maxScore;
                      return (
                        <td key={item.id} className="py-3 px-3 num">
                          <span
                            className={clsx(
                              'text-sm font-semibold',
                              isBest &&
                                'inline-block px-2 py-0.5 rounded-md bg-ok/15 text-[#167934] dark:text-[#5EE07F]'
                            )}
                          >
                            {sc ?? '非数值权益'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
