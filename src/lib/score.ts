import dayjs from 'dayjs';
import { AreaScope, Benefit } from '../types/activity';

export interface ScoreInput {
  benefit: Omit<Benefit, 'benefit_score'> & { benefit_score?: number | null };
  area_scope: AreaScope;
  start_date: string;
  end_date: string;
  is_long_term?: boolean;
  card_products?: string[];
  threshold?: Record<string, number | string> | null;
}

export const SCORE_WEIGHT_BREAKDOWN = [
  { label: '直接让利', weight: 45, desc: '返现率或折扣幅度，>=10% 满分' },
  { label: '封顶额度', weight: 20, desc: '单笔/月封顶金额对数映射' },
  { label: '门槛难度', weight: 15, desc: '无门槛 15 分，需高端卡/高消费递减' },
  { label: '覆盖广度', weight: 10, desc: '全国 10 / 省级或线上 6 / 单城 4 / 分行 2' },
  { label: '周期长度', weight: 10, desc: '>=1年 10 / >=3月 7 / >=1月 5 / 短期 2' },
] as const;

/**
 * 权益力度标准化打分（0-100 整数，非数值型权益返回 null）
 * 与 scripts/build_data.py 保持完全一致。
 */
export function calcBenefitScore(input: ScoreInput): number | null {
  const { benefit, area_scope, start_date, end_date, is_long_term = false, card_products = [], threshold } = input;

  const hasNumeric =
    benefit.cashback_rate != null ||
    benefit.discount_rate != null ||
    benefit.cap_amount != null ||
    benefit.points_multiplier != null ||
    benefit.installment_fee_rate != null ||
    benefit.gift_value_est != null;

  if ((benefit.type === 'service' || benefit.type === 'gift') && !hasNumeric) {
    return null;
  }
  if (
    benefit.type === 'service' &&
    benefit.cashback_rate == null &&
    benefit.discount_rate == null &&
    benefit.cap_amount == null
  ) {
    return null;
  }

  // 1. Direct benefit (0-45)
  let direct = 0;
  if (benefit.cashback_rate != null) {
    direct = Math.min(45, Math.max(0, (benefit.cashback_rate / 10) * 45));
  } else if (benefit.discount_rate != null) {
    const savePct = (1 - benefit.discount_rate) * 100;
    direct = Math.min(45, Math.max(0, (savePct / 10) * 45));
  } else if (benefit.points_multiplier != null) {
    direct = Math.min(45, Math.max(0, benefit.points_multiplier * 4.5));
  } else if (benefit.installment_fee_rate != null) {
    direct = Math.min(45, Math.max(10, 42 - benefit.installment_fee_rate * 4000));
  } else if (benefit.gift_value_est != null) {
    direct = Math.min(45, Math.max(10, (benefit.gift_value_est / 500) * 45));
  }

  // 2. Cap amount (0-20)
  const capVal = benefit.cap_amount ?? benefit.gift_value_est ?? null;
  let capScore = 0;
  if (capVal != null && capVal > 0) {
    capScore = Math.min(20, (20 * Math.log10(1 + capVal / 10)) / Math.log10(101));
  }

  // 3. Threshold difficulty (5-15)
  const rawMinSpend = benefit.threshold_amount ?? (typeof threshold?.min_spend === 'number' ? threshold.min_spend : null);
  const cardStr = card_products.join('');
  const needsVipOrAsset =
    ['钻石', '无限', '黑金', '私行', '经典白'].some((kw) => cardStr.includes(kw)) ||
    Boolean(threshold && threshold.asset_req);

  let thresholdScore = 15;
  if (needsVipOrAsset) {
    thresholdScore = 5;
  } else if (rawMinSpend == null || rawMinSpend <= 0) {
    thresholdScore = 15;
  } else if (rawMinSpend < 100) {
    thresholdScore = 13;
  } else if (rawMinSpend < 500) {
    thresholdScore = 12;
  } else if (rawMinSpend < 1000) {
    thresholdScore = 9;
  } else {
    thresholdScore = 8;
  }

  // 4. Area coverage (2-10)
  const scopeScoreMap: Record<AreaScope, number> = {
    national: 10,
    province: 6,
    online: 6,
    city: 4,
    branch: 2,
  };
  const areaScore = scopeScoreMap[area_scope];

  // 5. Duration (2-10)
  const days = is_long_term ? 365 : Math.max(1, dayjs(end_date).diff(dayjs(start_date), 'day') + 1);
  let durationScore = 2;
  if (days >= 365) {
    durationScore = 10;
  } else if (days >= 90) {
    durationScore = 7;
  } else if (days >= 30) {
    durationScore = 5;
  }

  const total = Math.round(direct + capScore + thresholdScore + areaScore + durationScore);
  return Math.max(0, Math.min(100, total));
}
