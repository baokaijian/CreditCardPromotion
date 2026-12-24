import { describe, expect, it } from 'vitest';
import { filterActivitiesByMyCards, matchActivityToCards } from '../src/lib/myCards';
import { ActivityIndexItem, UserCard } from '../src/types/activity';

function makeAct(overrides: Partial<ActivityIndexItem>): ActivityIndexItem {
  return {
    id: 'ACT-1',
    issuer_code: 'CMB',
    issuer_name: '招商银行',
    issuer_tier: 'T1',
    title: '周三5折美食饭票',
    summary: '周三5折',
    activity_types: ['threshold_reduction', 'dining'],
    card_products: ['招商银行个人信用卡'],
    card_brands: ['银联', 'Visa', 'Mastercard'],
    target_audience: ['存量'],
    area_scope: 'national',
    area_codes: [],
    exclude_area_codes: [],
    start_date: '2026-01-01',
    end_date: '2027-01-01',
    is_long_term: false,
    status: 'active',
    is_new: false,
    benefit: { type: 'discount', discount_rate: 0.5, cap_amount: 50, benefit_score: 75 },
    channel: ['app'],
    confidence: { level: 'A', verified: true },
    sources_count: 1,
    primary_source_url: 'https://cc.cmbchina.com/',
    tags: ['周三5折'],
    created_at: '2026-12-01T10:00:00+08:00',
    updated_at: '2026-12-24T09:00:00+08:00',
    version: 1,
    ...overrides,
  };
}

describe('myCards.ts 我的银行卡清单智能匹配', () => {
  const cmbStandardUnionPay: UserCard = {
    id: 'c1',
    bankCode: 'CMB',
    cardLevel: 'standard',
    cardBrands: ['银联'],
    createdAt: '2026-12-24T10:00:00Z',
  };

  const cmbPlatinumVisa: UserCard = {
    id: 'c2',
    bankCode: 'CMB',
    cardLevel: 'platinum',
    cardBrands: ['银联', 'Visa'],
    cardName: '经典白金卡',
    createdAt: '2026-12-24T10:00:00Z',
  };

  const spdbCarOwner: UserCard = {
    id: 'c3',
    bankCode: 'SPDB',
    cardLevel: 'car_owner',
    cardBrands: ['银联'],
    createdAt: '2026-12-24T10:00:00Z',
  };

  const icbcNewUser: UserCard = {
    id: 'c4',
    bankCode: 'ICBC',
    cardLevel: 'new_user',
    cardBrands: ['银联', 'Visa'],
    createdAt: '2026-12-24T10:00:00Z',
  };

  it('通用信用卡活动能匹配同银行且卡组织相符的普金卡', () => {
    const act = makeAct({});
    const res = matchActivityToCards(act, [cmbStandardUnionPay]);
    expect(res.matched).toBe(true);
    expect(res.matchedCards.map((c) => c.id)).toEqual(['c1']);
  });

  it('高端白金专属活动排除普金卡，精准匹配白金卡', () => {
    const vipAct = makeAct({
      id: 'CMB-VIP',
      card_products: ['经典白金卡', '钻石信用卡', '无限卡'],
      card_brands: ['银联', 'Visa'],
    });

    expect(matchActivityToCards(vipAct, [cmbStandardUnionPay]).matched).toBe(false);
    const vipRes = matchActivityToCards(vipAct, [cmbStandardUnionPay, cmbPlatinumVisa]);
    expect(vipRes.matched).toBe(true);
    expect(vipRes.matchedCards.map((c) => c.id)).toEqual(['c2']);
  });

  it('卡组织不匹配（如仅限 Visa 活动 vs 纯银联卡）时准确排除', () => {
    const visaOnlyAct = makeAct({
      id: 'CMB-VISA',
      card_products: ['招商银行个人信用卡'],
      card_brands: ['Visa'],
    });

    expect(matchActivityToCards(visaOnlyAct, [cmbStandardUnionPay]).matched).toBe(false);
    expect(matchActivityToCards(visaOnlyAct, [cmbPlatinumVisa]).matched).toBe(true);
  });

  it('车主专属活动与新户专属活动精准匹配对应卡类型', () => {
    const carAct = makeAct({
      id: 'SPDB-CAR',
      issuer_code: 'SPDB',
      card_products: ['浦发银联车主信用卡'],
      card_brands: ['银联'],
    });
    const newUserAct = makeAct({
      id: 'ICBC-NEW',
      issuer_code: 'ICBC',
      card_products: ['工银银联/Visa信用卡'],
      card_brands: ['银联', 'Visa'],
      target_audience: ['新户'],
    });

    const matched = filterActivitiesByMyCards([carAct, newUserAct], [spdbCarOwner, icbcNewUser]);
    expect(matched.map((m) => m.activity.id)).toEqual(['SPDB-CAR', 'ICBC-NEW']);

    // 存量标准卡不匹配纯新户活动
    const icbcStockCard: UserCard = {
      id: 'c5',
      bankCode: 'ICBC',
      cardLevel: 'standard',
      cardBrands: ['银联'],
      createdAt: '2026-12-24T10:00:00Z',
    };
    expect(matchActivityToCards(newUserAct, [icbcStockCard]).matched).toBe(false);
  });
});
