import { describe, expect, it } from 'vitest';
import rawBanks from '../public/data/banks.json';
import rawCommunity from '../public/data/community.json';
import rawIndex from '../public/data/index.json';
import { CURATED_BANK_CARDS } from '../src/data/bankCardsCatalog';
import { filterCommunityActivities } from '../src/lib/communityQuery';
import {
  filterActivitiesByMyCards,
  getBankCardCatalog,
  getEffectiveCardBrands,
  INTERNATIONAL_BRANDS,
  matchActivityToCards,
  sanitizeCardBrands,
} from '../src/lib/myCards';
import {
  ActivityIndexItem,
  CommunityActivity,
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
    card_brands: ['银联', 'Visa', 'Mastercard', 'AMEX'],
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

  it('招商银行百夫长（AMEX）适配招行支持AMEX的通用与高端活动，且严格排除不含AMEX的活动', () => {
    const cmbGeneral = makeAct({
      id: 'CMB-GEN',
      title: '掌上生活周三5折美食饭票',
      card_products: ['招商银行个人信用卡'],
      card_brands: ['银联', 'Visa', 'Mastercard', 'AMEX'],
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
    // 严格卡组织交集：不含 AMEX 的活动绝不误匹配纯 AMEX 百夫长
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

    const activeBanks = rawBanks.filter((b) => b.active && b.tier !== 'NETWORK');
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

  it('跨发卡行卡组织活动匹配：招商银行百夫长（AMEX）自动匹配美国运通官方权益，不误匹配其他卡组织', () => {
    const amexFhr = makeAct({
      id: 'AMEX-FHR',
      issuer_code: 'AMEX',
      issuer_name: '美国运通（卡组织）',
      issuer_tier: 'NETWORK',
      title: '美国运通百夫长 FHR 豪华酒店礼遇',
      card_products: ['百夫长黑金卡', '百夫长白金卡'],
      card_brands: ['AMEX'],
      target_audience: ['高端持卡人'],
    });
    const amexOffers = makeAct({
      id: 'AMEX-OFFERS',
      issuer_code: 'AMEX',
      issuer_name: '美国运通（卡组织）',
      issuer_tier: 'NETWORK',
      title: '美国运通 Amex Offers 精选商户返现',
      card_products: ['美国运通个人信用卡'],
      card_brands: ['AMEX'],
      target_audience: ['持卡人'],
    });
    const visaVip = makeAct({
      id: 'VISA-VIP',
      issuer_code: 'VISA',
      issuer_name: 'Visa（卡组织）',
      issuer_tier: 'NETWORK',
      title: 'Visa 御玺/无限卡境外豪华酒店连住优惠',
      card_products: ['Visa无限卡', 'Visa御玺卡', 'Visa白金卡'],
      card_brands: ['Visa'],
      target_audience: ['高端持卡人'],
    });
    const unionpayAll = makeAct({
      id: 'UP-ALL',
      issuer_code: 'UNIONPAY',
      issuer_name: '中国银联（卡组织）',
      issuer_tier: 'NETWORK',
      title: '云闪付有礼乐开花 62银联信用卡消费抽红包',
      card_products: ['62开头银联个人信用卡'],
      card_brands: ['银联'],
      target_audience: ['持卡人'],
    });
    const unionpayVip = makeAct({
      id: 'UP-VIP',
      issuer_code: 'UNIONPAY',
      issuer_name: '中国银联（卡组织）',
      issuer_tier: 'NETWORK',
      title: '银联白金/钻石卡权益U赏机场贵宾厅',
      card_products: ['银联钻石卡', '银联白金卡'],
      card_brands: ['银联'],
      target_audience: ['高端持卡人'],
    });

    // 1) 招商银行百夫长白金卡（AMEX）自动匹配美国运通 FHR 与 Amex Offers，不匹配 Visa/银联卡组织活动
    const fhrMatch = matchActivityToCards(amexFhr, [cmbCenturionAmex]);
    expect(fhrMatch.matched).toBe(true);
    expect(fhrMatch.isNetworkMatch).toBe(true);
    expect(matchActivityToCards(amexOffers, [cmbCenturionAmex]).matched).toBe(true);
    expect(matchActivityToCards(visaVip, [cmbCenturionAmex]).matched).toBe(false);
    expect(matchActivityToCards(unionpayAll, [cmbCenturionAmex]).matched).toBe(false);

    // 2) 即使用户保存「招商银行百夫长白金卡」时忘了手动勾选 AMEX 卡组织，也能通过卡名自动识别并匹配美国运通活动
    const centurionWithoutBrandTicked: UserCard = {
      id: 'c-centurion-no-brand',
      bankCode: 'CMB',
      cardLevel: 'diamond',
      cardBrands: [],
      cardName: '招商银行百夫长白金卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(amexFhr, [centurionWithoutBrandTicked]).matched).toBe(true);
    expect(matchActivityToCards(amexOffers, [centurionWithoutBrandTicked]).matched).toBe(true);

    // 3) 普通美国运通蓝盒子普卡：可匹配 Amex Offers，但不误匹配百夫长专属 FHR
    const amexBlueStandard: UserCard = {
      id: 'c-amex-blue',
      bankCode: 'PAB',
      cardLevel: 'standard',
      cardBrands: ['AMEX'],
      cardName: '平安美国运通蓝盒子普卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(amexOffers, [amexBlueStandard]).matched).toBe(true);
    expect(matchActivityToCards(amexFhr, [amexBlueStandard]).matched).toBe(false);

    // 4) 浙商银行红利卡（银联普卡）：自动匹配云闪付有礼乐开花，但不误匹配银联白金/钻石专属贵宾厅
    expect(matchActivityToCards(unionpayAll, [czbHongli]).matched).toBe(true);
    expect(matchActivityToCards(unionpayVip, [czbHongli]).matched).toBe(false);
  });

  it('全卡组织（银联 / 万事达 / Visa / JCB）细分层级与产品要求精准匹配', () => {
    // 中国银联：通用 / 车主 / 无界 / 白金+ / 钻石专属
    const upAll = makeAct({
      id: 'UP-GEN',
      issuer_code: 'UNIONPAY',
      issuer_tier: 'NETWORK',
      title: '云闪付有礼乐开花',
      card_products: ['62开头银联个人信用卡'],
      card_brands: ['银联'],
    });
    const upCar = makeAct({
      id: 'UP-CAR',
      issuer_code: 'UNIONPAY',
      issuer_tier: 'NETWORK',
      title: '银联车主生活加油洗车立减',
      card_products: ['银联车主卡', '银联汽车信用卡'],
      card_brands: ['银联'],
    });
    const upWujie = makeAct({
      id: 'UP-WUJIE',
      issuer_code: 'UNIONPAY',
      issuer_tier: 'NETWORK',
      title: '银联无界卡数字生活礼遇',
      card_products: ['银联无界卡', '银联数字信用卡'],
      card_brands: ['银联'],
    });
    const upPlatPlus = makeAct({
      id: 'UP-PLAT',
      issuer_code: 'UNIONPAY',
      issuer_tier: 'NETWORK',
      title: '银联白金/钻石自助餐两人同行一人免单',
      card_products: ['银联钻石卡', '银联白金卡'],
      card_brands: ['银联'],
    });
    const upDiamondOnly = makeAct({
      id: 'UP-DIAMOND',
      issuer_code: 'UNIONPAY',
      issuer_tier: 'NETWORK',
      title: '银联钻石卡专属接送机与健康服务',
      card_products: ['银联钻石卡'],
      card_brands: ['银联'],
    });

    // Visa：通用 / 留学全币种 / 白金御玺+ / 无限卡专属
    const visaAll = makeAct({
      id: 'VISA-GEN',
      issuer_code: 'VISA',
      issuer_tier: 'NETWORK',
      title: 'Visa 境外精选商户立减',
      card_products: ['Visa个人信用卡'],
      card_brands: ['Visa'],
    });
    const visaStudy = makeAct({
      id: 'VISA-STUDY',
      issuer_code: 'VISA',
      issuer_tier: 'NETWORK',
      title: 'Visa 留学/全币种学费返现',
      card_products: ['Visa留学信用卡', 'Visa全币种信用卡', 'Visa卓隽卡'],
      card_brands: ['Visa'],
    });
    const visaPlatPlus = makeAct({
      id: 'VISA-PLAT',
      issuer_code: 'VISA',
      issuer_tier: 'NETWORK',
      title: 'Visa 御玺/无限/白金豪华酒店连住',
      card_products: ['Visa无限卡', 'Visa御玺卡', 'Visa白金卡'],
      card_brands: ['Visa'],
    });
    const visaInfiniteOnly = makeAct({
      id: 'VISA-INF',
      issuer_code: 'VISA',
      issuer_tier: 'NETWORK',
      title: 'Visa 无限卡专属礼宾与米其林餐飨',
      card_products: ['Visa无限卡'],
      card_brands: ['Visa'],
    });

    // 万事达：通用(环球赏/万事网联) / 世界白金+ / 世界之极专属
    const mcAll = makeAct({
      id: 'MC-GEN',
      issuer_code: 'MASTERCARD',
      issuer_tier: 'NETWORK',
      title: '万事达环球赏 / 万事网联境内立减',
      card_products: ['万事达个人信用卡', '万事达双应用芯片卡'],
      card_brands: ['Mastercard'],
    });
    const mcWorldPlus = makeAct({
      id: 'MC-WORLD',
      issuer_code: 'MASTERCARD',
      issuer_tier: 'NETWORK',
      title: '万事达世界/世界之极/白金酒店住3付2',
      card_products: ['万事达世界之极卡', '万事达世界卡', '万事达白金卡'],
      card_brands: ['Mastercard'],
    });
    const mcEliteOnly = makeAct({
      id: 'MC-ELITE',
      issuer_code: 'MASTERCARD',
      issuer_tier: 'NETWORK',
      title: '万事达世界之极卡顶级会籍匹配',
      card_products: ['万事达世界之极卡'],
      card_brands: ['Mastercard'],
    });

    // 1. 银联白金卡 vs 银联钻石卡 vs 银联车主卡 vs 银联无界卡
    const cmbClassicDual: UserCard = {
      id: 'dual-classic',
      bankCode: 'CMB',
      cardLevel: 'platinum',
      cardBrands: ['银联', 'Visa'],
      cardName: '招商银行经典白金卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    // 双标白金卡同时匹配银联(通用+白金)与Visa(通用+留学+白金)，不误匹配银联钻石专属、Visa无限专属、车主、无界或万事达
    expect(matchActivityToCards(upAll, [cmbClassicDual]).matched).toBe(true);
    expect(matchActivityToCards(upPlatPlus, [cmbClassicDual]).matched).toBe(true);
    expect(matchActivityToCards(upDiamondOnly, [cmbClassicDual]).matched).toBe(false);
    expect(matchActivityToCards(upCar, [cmbClassicDual]).matched).toBe(false);
    expect(matchActivityToCards(upWujie, [cmbClassicDual]).matched).toBe(false);
    expect(matchActivityToCards(visaAll, [cmbClassicDual]).matched).toBe(true);
    expect(matchActivityToCards(visaPlatPlus, [cmbClassicDual]).matched).toBe(true);
    expect(matchActivityToCards(visaStudy, [cmbClassicDual]).matched).toBe(true);
    expect(matchActivityToCards(visaInfiniteOnly, [cmbClassicDual]).matched).toBe(false);
    expect(matchActivityToCards(mcAll, [cmbClassicDual]).matched).toBe(false);

    // 银联钻石卡匹配钻石专属 + 白金+ + 通用
    const cmbDiamondUp: UserCard = {
      id: 'cmb-diamond',
      bankCode: 'CMB',
      cardLevel: 'diamond',
      cardBrands: ['银联'],
      cardName: '招商银行钻石信用卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(upDiamondOnly, [cmbDiamondUp]).matched).toBe(true);
    expect(matchActivityToCards(upPlatPlus, [cmbDiamondUp]).matched).toBe(true);

    // 银联车主卡匹配车主专属 + 通用，不匹配无界/白金
    expect(matchActivityToCards(upCar, [spdbCarOwner]).matched).toBe(true);
    expect(matchActivityToCards(upAll, [spdbCarOwner]).matched).toBe(true);
    expect(matchActivityToCards(upWujie, [spdbCarOwner]).matched).toBe(false);

    // 银联无界卡匹配无界专属 + 通用
    const icbcWujie: UserCard = {
      id: 'icbc-wujie',
      bankCode: 'ICBC',
      cardLevel: 'cobrand',
      cardBrands: ['银联'],
      cardName: '工银银联无界数字信用卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(upWujie, [icbcWujie]).matched).toBe(true);
    expect(matchActivityToCards(upAll, [icbcWujie]).matched).toBe(true);

    // 2. Visa 无限卡 vs Visa 留学卡 vs Visa 普卡
    const cmbVisaInf: UserCard = {
      id: 'cmb-visa-inf',
      bankCode: 'CMB',
      cardLevel: 'diamond',
      cardBrands: ['Visa'],
      cardName: '招商银行Visa无限卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(visaInfiniteOnly, [cmbVisaInf]).matched).toBe(true);
    expect(matchActivityToCards(visaPlatPlus, [cmbVisaInf]).matched).toBe(true);

    const bocStudyVisa: UserCard = {
      id: 'boc-study',
      bankCode: 'BOC',
      cardLevel: 'overseas',
      cardBrands: ['Visa'],
      cardName: '中银长城卓隽留学卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(visaStudy, [bocStudyVisa]).matched).toBe(true);
    expect(matchActivityToCards(visaAll, [bocStudyVisa]).matched).toBe(true);
    expect(matchActivityToCards(visaInfiniteOnly, [bocStudyVisa]).matched).toBe(false);

    const visaStandard: UserCard = {
      id: 'visa-std',
      bankCode: 'ICBC',
      cardLevel: 'standard',
      cardBrands: ['Visa'],
      cardName: '工行Visa标准金卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(visaAll, [visaStandard]).matched).toBe(true);
    expect(matchActivityToCards(visaStudy, [visaStandard]).matched).toBe(false);
    expect(matchActivityToCards(visaPlatPlus, [visaStandard]).matched).toBe(false);

    // 3. 万事达世界之极 vs 万事达世界/双应用白金 vs 万事达普卡
    const bocWorldElite: UserCard = {
      id: 'boc-we',
      bankCode: 'BOC',
      cardLevel: 'diamond',
      cardBrands: ['Mastercard'],
      cardName: '中银长城万事达世界之极卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(mcEliteOnly, [bocWorldElite]).matched).toBe(true);
    expect(matchActivityToCards(mcWorldPlus, [bocWorldElite]).matched).toBe(true);
    expect(matchActivityToCards(mcAll, [bocWorldElite]).matched).toBe(true);

    const icbcMcChipPlat: UserCard = {
      id: 'icbc-mc-plat',
      bankCode: 'ICBC',
      cardLevel: 'platinum',
      cardBrands: ['Mastercard'],
      cardName: '工银万事达双应用芯片白金卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(mcAll, [icbcMcChipPlat]).matched).toBe(true);
    expect(matchActivityToCards(mcWorldPlus, [icbcMcChipPlat]).matched).toBe(true);
    expect(matchActivityToCards(mcEliteOnly, [icbcMcChipPlat]).matched).toBe(false);

    const mcStandard: UserCard = {
      id: 'mc-std',
      bankCode: 'CMB',
      cardLevel: 'standard',
      cardBrands: ['Mastercard'],
      cardName: '招行万事达标准金卡',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(matchActivityToCards(mcAll, [mcStandard]).matched).toBe(true);
    expect(matchActivityToCards(mcWorldPlus, [mcStandard]).matched).toBe(false);
    expect(matchActivityToCards(mcEliteOnly, [mcStandard]).matched).toBe(false);
  });

  it('严格精确匹配红线：纯 Visa 卡绝不匹配建行万事达/银联专属活动，且全量卡目录禁止互斥国际卡组织并存', () => {
    // 1. 国际卡组织严格互斥清洗
    expect(sanitizeCardBrands(['Visa', 'Mastercard'])).toEqual(['Visa']);
    expect(sanitizeCardBrands(['AMEX', 'Visa', 'Mastercard'])).toEqual(['AMEX']);
    expect(sanitizeCardBrands(['银联', 'Visa'])).toEqual(['银联', 'Visa']);

    // 2. 用户显式选择 Visa 时，即便卡名含斜杠历史文案，也绝不强制注入 Mastercard 或 银联
    const legacyNamedVisaCard: UserCard = {
      id: 'ccb-visa-legacy',
      bankCode: 'CCB',
      cardLevel: 'overseas',
      cardBrands: ['Visa'],
      cardName: '龙卡MUSE / 全球支付全币种信用卡（Visa / 万事达）',
      createdAt: '2027-01-02T00:00:00Z',
    };
    expect(getEffectiveCardBrands(legacyNamedVisaCard)).toEqual(['Visa']);

    // 3. 建行纯 Visa 卡绝不匹配建行万事达卡活动、建行仅限银联的活动或万事达卡组织活动
    const ccbMastercardAct = makeAct({
      id: 'CCB-MC-ONLY',
      issuer_code: 'CCB',
      issuer_name: '中国建设银行',
      title: '建行万事达双应用芯片卡境外笔笔返现',
      card_products: ['建行龙卡信用卡'],
      card_brands: ['Mastercard'],
    });
    const ccbUnionPayOnlyAct = makeAct({
      id: 'CCB-UP-ONLY',
      issuer_code: 'CCB',
      issuer_name: '中国建设银行',
      title: 'Apple/小米/vivo至高24期0息分期',
      card_products: ['建行龙卡信用卡'],
      card_brands: ['银联'],
    });
    const mcNetworkAct = makeAct({
      id: 'MC-NET',
      issuer_code: 'MASTERCARD',
      issuer_tier: 'NETWORK',
      title: '万事达环球赏返现',
      card_products: ['万事达个人信用卡'],
      card_brands: ['Mastercard'],
    });

    expect(matchActivityToCards(ccbMastercardAct, [legacyNamedVisaCard]).matched).toBe(false);
    expect(matchActivityToCards(ccbUnionPayOnlyAct, [legacyNamedVisaCard]).matched).toBe(false);
    expect(matchActivityToCards(mcNetworkAct, [legacyNamedVisaCard]).matched).toBe(false);

    // 4. 在真实全量数据（public/data/index.json）中端到端验证：纯 Visa 卡命中的每条活动都必须包含 Visa
    const realIndex = rawIndex as ActivityIndexItem[];
    const ccbVisaCard: UserCard = {
      id: 'real-ccb-visa',
      bankCode: 'CCB',
      cardLevel: 'overseas',
      cardBrands: ['Visa'],
      cardName: '龙卡MUSE / 全球支付信用卡（Visa单标）',
      createdAt: '2027-01-02T00:00:00Z',
    };
    const realVisaMatches = filterActivitiesByMyCards(realIndex, [ccbVisaCard]);
    expect(realVisaMatches.length).toBeGreaterThan(0);
    for (const { activity } of realVisaMatches) {
      expect(
        activity.card_brands.includes('Visa'),
        `纯 Visa 卡误匹配了不含 Visa 的活动 ${activity.id} (${activity.title})`
      ).toBe(true);
      expect(activity.issuer_code).not.toBe('MASTERCARD');
      expect(activity.issuer_code).not.toBe('UNIONPAY');
      expect(activity.issuer_code).not.toBe('AMEX');
      expect(activity.issuer_code).not.toBe('JCB');
    }

    // 5. 社区参考精准校验：工行纯 Visa 卡在「仅看适合我持卡」下不命中工行万事达专属攻略
    const icbcVisaCard: UserCard = {
      id: 'real-icbc-visa',
      bankCode: 'ICBC',
      cardLevel: 'overseas',
      cardBrands: ['Visa'],
      cardName: '工银环球旅行Plus信用卡（Visa）',
      createdAt: '2027-01-02T00:00:00Z',
    };
    const commHits = filterCommunityActivities(rawCommunity as CommunityActivity[], {
      search: '',
      banks: [],
      platform: 'all',
      category: 'all',
      onlyMyBanks: true,
      myBankCodes: new Set(['ICBC']),
      myCards: [icbcVisaCard],
      showEnded: false,
    });
    expect(commHits.some((c) => c.id === 'COMM-FLYERT-ICBC-001')).toBe(false);

    // 6. 目录红线：CURATED_BANK_CARDS 及全部 38 家银行动态目录中，任何单张卡片均不得同时包含 ≥2 个国际卡组织
    for (const item of CURATED_BANK_CARDS) {
      const intlCount = item.brands.filter((b) => INTERNATIONAL_BRANDS.has(b)).length;
      expect(intlCount, `目录卡 ${item.id} (${item.name}) 含多个互斥国际卡组织`).toBeLessThanOrEqual(1);
    }
    const activeBanks = rawBanks.filter((b) => b.active && b.tier !== 'NETWORK');
    for (const bank of activeBanks) {
      const catalog = getBankCardCatalog(bank.code, realIndex, bank.short_name);
      for (const item of catalog) {
        const intlCount = item.brands.filter((b) => INTERNATIONAL_BRANDS.has(b)).length;
        expect(
          intlCount,
          `${bank.name} 动态目录卡 ${item.name} 含多个互斥国际卡组织: ${item.brands.join(',')}`
        ).toBeLessThanOrEqual(1);
      }
    }
  });
});
