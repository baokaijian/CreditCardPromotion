import { describe, expect, it } from 'vitest';
import { calcBenefitScore } from '../src/lib/score';

describe('score.ts 权益力度评分', () => {
  it('高返现（>=10%）+ 高封顶 + 无门槛 + 全国 + 长期 -> 满分 100', () => {
    const score = calcBenefitScore({
      benefit: {
        type: 'cashback',
        cashback_rate: 12,
        cap_amount: 2000,
        threshold_amount: 0,
      },
      area_scope: 'national',
      start_date: '2026-01-01',
      end_date: '2026-12-31',
      is_long_term: true,
    });
    expect(score).toBe(100);
  });

  it('低返现 + 低封顶 + 高端卡门槛 + 单分行 + 短期 -> 显著低分', () => {
    const score = calcBenefitScore({
      benefit: {
        type: 'cashback',
        cashback_rate: 1,
        cap_amount: 20,
        threshold_amount: 1000,
      },
      area_scope: 'branch',
      start_date: '2026-06-01',
      end_date: '2026-06-10',
      card_products: ['钻石卡'],
    });
    expect(score).not.toBeNull();
    expect(score!).toBeGreaterThanOrEqual(15);
    expect(score!).toBeLessThan(30);
  });

  it('非数值型权益（service/gift 且无金额参数）返回 null', () => {
    expect(
      calcBenefitScore({
        benefit: { type: 'service' },
        area_scope: 'national',
        start_date: '2026-01-01',
        end_date: '2026-12-31',
      })
    ).toBeNull();

    expect(
      calcBenefitScore({
        benefit: { type: 'gift' },
        area_scope: 'province',
        start_date: '2026-01-01',
        end_date: '2026-06-30',
      })
    ).toBeNull();
  });

  it('折扣型活动正确换算直接让利分并处于 0-100 整数区间', () => {
    const score = calcBenefitScore({
      benefit: {
        type: 'discount',
        discount_rate: 0.5,
        cap_amount: 50,
        threshold_amount: 100,
      },
      area_scope: 'national',
      start_date: '2026-01-01',
      end_date: '2026-12-31',
      is_long_term: true,
    });
    expect(Number.isInteger(score)).toBe(true);
    expect(score!).toBeGreaterThanOrEqual(75);
    expect(score!).toBeLessThanOrEqual(95);
  });
});
