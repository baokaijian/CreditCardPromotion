import { describe, expect, it } from 'vitest';
import rawBanks from '../public/data/banks.json';
import {
  filterActivitiesByMyCards,
  getBankCardCatalog,
  matchActivityToCards,
} from '../src/lib/myCards';
import {
  ActivityIndexItem,
  USER_CARD_LEVEL_ORDER,
  UserCard,
} from '../src/types/activity';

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

describe('myCards.ts 我的银行卡清单智能匹配与按卡目录', () => {
  const cmbStandardUnionPay: UserCard = {
    id: 'c1',
    bankCode: 'CMB',
    cardLevel: 'standard',
    cardBrands: ['银联'],
    createdAt: '2026-12-24T10:00:00Z',
  };

  const cmbCenturionAmex: UserCard = {
    id: 'c-centurion',
    bankCode: 'CMB',
    cardLevel: 'platinum',
    cardBrands: ['AMEX'],
    cardName: '百夫长白金卡',
    createdAt: '2026-12-24T10:00:00Z',
  };

  const czbHongli: UserCard = {
    id: 'c-czb',
    bankCode: 'CZBANK',
    cardLevel: 'cobrand',
    cardBrands: ['银联'],
    cardName: '浙商红利信用卡',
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

  it('招商银行百夫长（AMEX）同时适配招行高端卡活动与招行普通/通用卡活动', () => {
    const cmbGeneral = makeAct({
      id: 'CMB-GEN',
      title: '掌上生活周三5折美食饭票',
      card_products: ['招商银行个人信用卡'],
      card_brands: ['银联', 'Visa', 'Mastercard'], // 即使仅列常见卡组织，全行通用活动仍适配百夫长
    });
    const cmbHighTier = makeAct({
      id: 'CMB-VIP',
      title: '2026-2027年度高端信用卡酒店与乐园礼遇',
      card_products: ['百夫长黑金卡', '百夫长白金卡', '经典白金卡', '钻石信用卡'],
      card_brands: ['银联', 'Visa', 'AMEX'],
    });
    const cmbUnionPayOnly = makeAct({
      id: 'CMB-UP-ONLY',
      title: '银联白金及全币种国际白金卡境外笔笔1%返现',
      card_products: ['钻石卡', '自由人生白金卡', '银联白金卡'],
      card_brands: ['银联', 'Visa', 'Mastercard'],
    });

    expect(matchActivityToCards(cmbGeneral, [cmbCenturionAmex]).matched).toBe(true);
    expect(matchActivityToCards(cmbHighTier, [cmbCenturionAmex]).matched).toBe(true);
    // 明确限定银联/Visa/Mastercard 境外返现的活动不会误匹配纯 AMEX 百夫长
    expect(matchActivityToCards(cmbUnionPayOnly, [cmbCenturionAmex]).matched).toBe(false);
  });

  it('同时持有招商银行百夫长与浙商银行红利卡时，两家银行活动互不干扰且均准确匹配', () => {
    const cmbAct = makeAct({ id: 'CMB-1', issuer_code: 'CMB' });
    const czbAct = makeAct({
      id: 'CZB-1',
      issuer_code: 'CZBANK',
      issuer_name: '浙商银行',
      title: '浙商红利卡微信支付宝1%立减金返现',
      card_products: ['浙商红利信用卡', '诗画浙江文旅联名卡'],
      card_brands: ['银联'],
    });

    const matched = filterActivitiesByMyCards([cmbAct, czbAct], [cmbCenturionAmex, czbHongli]);
    expect(matched.map((m) => m.activity.id)).toEqual(['CMB-1', 'CZB-1']);
  });

  it('高端白金专属活动排除普金卡', () => {
    const vipAct = makeAct({
      id: 'CMB-VIP',
      title: '高端信用卡礼遇',
      card_products: ['经典白金卡', '钻石信用卡', '无限卡'],
      card_brands: ['银联', 'Visa'],
    });

    expect(matchActivityToCards(vipAct, [cmbStandardUnionPay]).matched).toBe(false);
  });

  it('明确限定 Visa 组织的活动不会匹配纯银联卡', () => {
    const visaOnlyAct = makeAct({
      id: 'CITIC-VISA',
      issuer_code: 'CITICB',
      title: 'Visa卡境外四大场景最高30%返现',
      card_products: ['中信银行Visa信用卡'],
      card_brands: ['Visa'],
    });

    const citicUnionPay: UserCard = {
      id: 'citic-up',
      bankCode: 'CITICB',
      cardLevel: 'standard',
      cardBrands: ['银联'],
      createdAt: '2026-12-24T10:00:00Z',
    };

    expect(matchActivityToCards(visaOnlyAct, [citicUnionPay]).matched).toBe(false);
  });

  it('车主专属活动与新户专属活动精准匹配对应卡类型', () => {
    const carAct = makeAct({
      id: 'SPDB-CAR',
      issuer_code: 'SPDB',
      title: '银联车主卡加油/充电85折返现',
      card_products: ['浦发银联车主信用卡'],
      card_brands: ['银联'],
    });
    const newUserAct = makeAct({
      id: 'ICBC-NEW',
      issuer_code: 'ICBC',
      title: '2026年爱购新客礼',
      card_products: ['工银银联/Visa信用卡'],
      card_brands: ['银联', 'Visa'],
      target_audience: ['新户'],
    });

    const matched = filterActivitiesByMyCards([carAct, newUserAct], [spdbCarOwner, icbcNewUser]);
    expect(matched.map((m) => m.activity.id)).toEqual(['SPDB-CAR', 'ICBC-NEW']);
  });

  it('getBankCardCatalog 按银行返回结构化卡种下拉列表，且全部 38 家活跃银行均覆盖所有 10 类卡型', () => {
    const cmbCards = getBankCardCatalog('CMB', [], '招商银行');
    expect(cmbCards.some((c) => c.name.includes('百夫长黑金卡'))).toBe(true);
    expect(cmbCards.some((c) => c.name.includes('百夫长白金卡'))).toBe(true);
    expect(cmbCards.some((c) => c.name.includes('经典白金卡'))).toBe(true);

    const czbCards = getBankCardCatalog('CZBANK', [], '浙商银行');
    expect(czbCards.some((c) => c.name.includes('浙商红利信用卡'))).toBe(true);

    const activeBanks = rawBanks.filter((b) => b.active);
    expect(activeBanks.length).toBeGreaterThanOrEqual(38);
    for (const bank of activeBanks) {
      const catalog = getBankCardCatalog(bank.code, [], bank.short_name);
      for (const lvl of USER_CARD_LEVEL_ORDER) {
        expect(
          catalog.some((c) => c.level === lvl),
          `${bank.name} 缺少卡类型 ${lvl}`
        ).toBe(true);
      }
    }
  });
});
