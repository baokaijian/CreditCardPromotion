import { BankCardCatalogItem, CURATED_BANK_CARDS } from '../data/bankCardsCatalog';
import {
  ActivityIndexItem,
  USER_CARD_LEVEL_LABELS,
  USER_CARD_LEVEL_ORDER,
  UserCard,
  UserCardLevel,
} from '../types/activity';

export type { BankCardCatalogItem };

/**
 * 卡组织发行方代码 -> 标准卡组织标识映射
 * 当活动由美国运通/中国银联/Visa/万事达/JCB等卡组织直接提供时，跨发卡行按持卡的卡组织与等级/产品要求匹配。
 */
export const CARD_NETWORK_ISSUER_TO_BRAND: Record<string, string> = {
  AMEX: 'AMEX',
  UNIONPAY: '银联',
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
  JCB: 'JCB',
};

export const CARD_NETWORK_LABELS: Record<string, string> = {
  AMEX: '美国运通',
  UNIONPAY: '中国银联',
  VISA: 'Visa',
  MASTERCARD: '万事达卡',
  JCB: 'JCB',
};

const VIP_HIGH_KEYWORDS = [
  '钻石',
  '无限',
  '黑金',
  '百夫长',
  '私行',
  '私人银行',
  '卓越理财',
  '超白金',
  '大山白',
  '世界之极',
  'World Elite',
  '御尊',
  '巅峰',
];
const PLATINUM_KEYWORDS = [
  '白金',
  '经典白',
  '自由人生',
  '行悠白',
  '悦享白',
  '菁英白',
  'Safari',
  '臻程',
  '精粹白',
  '白麒麟',
  'AE白',
  '鼎致',
  '御玺',
  'Signature',
  '世界卡',
  '高端',
];
const CAR_KEYWORDS = ['车主', '乐驾', '汽车卡', '汽车信用卡', '好车主', '爱车', '车车', '奕驾', '爱驾'];
const TRAVEL_KEYWORDS = ['国航', '东航', '南航', '海航', '厦航', '航司', '酒店', '万豪', 'IHG', '香格里拉', '携程', '商旅', '文旅'];
const OVERSEAS_KEYWORDS = ['全币种', '多币种', '留学', '环球', '跨境', '卓隽', 'MUSE', '海淘', '全球支付'];
const YOUTH_KEYWORDS = ['青春', '年轻', '校园', 'YOUNG', '女性', '女人花', '真情', '妈妈', '蜜卡', '颜卡', '星座'];
const OFFICIAL_KEYWORDS = ['公务卡'];
const WUJIE_KEYWORDS = ['无界', '数字信用卡'];
const COBRAND_SPECIFIC_KEYWORDS = [
  '山姆',
  'Huawei Card',
  '诗画浙江',
  '红利',
  'U选',
  'AI生活',
  '福主题',
  '恒星',
  '耀红',
  '悦蓝',
  '玫瑰金',
  '双龙',
  '旅游节',
  '淘票票',
  '环球旅行',
  '留学',
];
const GENERIC_PRODUCT_KEYWORDS = [
  '个人信用卡',
  '指定信用卡',
  '标准',
  '全币种/标准',
  '龙卡信用卡',
  '丰收信用卡',
  '银联信用卡',
  '银联卡',
  '银行卡',
  '主卡',
];

const BRAND_RESTRICTED_TITLE_PATTERNS: Array<{ brand: string; pattern: RegExp }> = [
  { brand: 'Visa', pattern: /\bVisa\b/i },
  { brand: 'Mastercard', pattern: /万事达|Mastercard/i },
  { brand: 'AMEX', pattern: /运通|百夫长|AMEX/i },
  { brand: 'JCB', pattern: /\bJCB\b/i },
  { brand: '银联', pattern: /62开头|62银联|银联双标|银联车主|银联手机Pay|银联白金|云闪付/i },
];

export type MatchSource = 'issuer' | 'network';

export interface ActivityCardMatch {
  matched: boolean;
  matchedCards: UserCard[];
  reasons: string[];
  matchSources: MatchSource[];
  isNetworkMatch: boolean;
}

export function isCardNetworkActivity(
  activity: Pick<ActivityIndexItem, 'issuer_code'> & { issuer_tier?: string }
): boolean {
  return (
    activity.issuer_tier === 'NETWORK' ||
    Object.prototype.hasOwnProperty.call(CARD_NETWORK_ISSUER_TO_BRAND, activity.issuer_code)
  );
}

/**
 * 综合用户勾选的卡组织与卡片名称自动推断卡组织
 * 避免用户在卡包中仅填具体卡名（如「百夫长白金」「Visa无限」「世界之极」「无界卡」「JCB白金」）而漏勾卡组织时漏匹配
 */
export function getEffectiveCardBrands(card: UserCard): string[] {
  const set = new Set<string>(card.cardBrands);
  const name = (card.cardName ?? '').trim();
  if (name) {
    if (/百夫长|运通|AMEX|AE白|Safari|耀红|蓝盒子/i.test(name)) set.add('AMEX');
    if (/\bVisa\b|御玺|无限|Signature|Infinite/i.test(name)) set.add('Visa');
    if (/万事达|Mastercard|世界之极|世界卡|World\s*Elite|万事网联|双应用芯片/i.test(name)) {
      set.add('Mastercard');
    }
    if (/\bJCB\b|御尊/i.test(name)) set.add('JCB');
    if (/银联|无界|62开头|丰收|龙卡/i.test(name)) set.add('银联');
  }
  return Array.from(set);
}

function inferLevelFromProduct(product: string): UserCardLevel {
  if (OFFICIAL_KEYWORDS.some((k) => product.includes(k))) return 'official';
  if (CAR_KEYWORDS.some((k) => product.includes(k))) return 'car_owner';
  if (VIP_HIGH_KEYWORDS.some((k) => product.includes(k))) return 'diamond';
  if (OVERSEAS_KEYWORDS.some((k) => product.includes(k))) return 'overseas';
  if (TRAVEL_KEYWORDS.some((k) => product.includes(k))) return 'travel';
  if (PLATINUM_KEYWORDS.some((k) => product.includes(k))) return 'platinum';
  if (YOUTH_KEYWORDS.some((k) => product.includes(k))) return 'youth';
  if (COBRAND_SPECIFIC_KEYWORDS.some((k) => product.includes(k))) return 'cobrand';
  return 'standard';
}

const DEFAULT_FALLBACK_CARDS_BY_LEVEL: Record<UserCardLevel, { suffix: string; brands: string[] }> = {
  diamond: { suffix: '钻石 / 无限 / 黑金高端卡', brands: ['银联', 'Visa'] },
  platinum: { suffix: '白金信用卡', brands: ['银联'] },
  travel: { suffix: '商旅 / 航司 / 酒店联名卡', brands: ['银联'] },
  overseas: { suffix: '境外 / 全币种 / 留学卡', brands: ['Visa', 'Mastercard'] },
  car_owner: { suffix: '车主信用卡', brands: ['银联'] },
  cobrand: { suffix: '电商 / 商超 / 文旅联名卡', brands: ['银联'] },
  youth: { suffix: '年轻 / 校园 / 女性主题卡', brands: ['银联'] },
  standard: { suffix: '标准 / 普金信用卡', brands: ['银联'] },
  official: { suffix: '公务卡', brands: ['银联'] },
  new_user: { suffix: '新户首卡 / 拟申办信用卡', brands: ['银联'] },
};

export function getBankCardCatalog(
  bankCode: string,
  activities: ActivityIndexItem[],
  bankShortName?: string,
  filterLevel?: UserCardLevel | 'all'
): BankCardCatalogItem[] {
  const result: BankCardCatalogItem[] = [];
  const seenNames = new Set<string>();
  const prefix = bankShortName ? `${bankShortName}` : '本行';

  for (const item of CURATED_BANK_CARDS) {
    if (item.bankCode !== bankCode) continue;
    result.push(item);
    seenNames.add(item.name.toLowerCase());
  }

  for (const act of activities) {
    if (act.issuer_code !== bankCode) continue;
    for (const rawProduct of act.card_products) {
      const cleaned = rawProduct.replace(/（[^）]*）/g, '').trim();
      if (!cleaned || cleaned.length < 2) continue;
      const lower = cleaned.toLowerCase();
      if (
        seenNames.has(lower) ||
        result.some(
          (r) =>
            r.name.toLowerCase().includes(lower) ||
            lower.includes(r.name.toLowerCase()) ||
            r.aliases?.some((al) => al.toLowerCase() === lower)
        )
      ) {
        continue;
      }
      seenNames.add(lower);
      result.push({
        id: `${bankCode}-ACT-${result.length + 1}`,
        bankCode,
        name: cleaned,
        level: inferLevelFromProduct(cleaned),
        brands: act.card_brands.length > 0 ? act.card_brands : ['银联'],
      });
    }
  }

  for (const lvl of USER_CARD_LEVEL_ORDER) {
    if (!result.some((item) => item.level === lvl)) {
      const def = DEFAULT_FALLBACK_CARDS_BY_LEVEL[lvl];
      result.push({
        id: `${bankCode}-GEN-${lvl.toUpperCase()}`,
        bankCode,
        name: `${prefix}${def.suffix}`,
        level: lvl,
        brands: def.brands,
      });
    }
  }

  result.sort(
    (a, b) => USER_CARD_LEVEL_ORDER.indexOf(a.level) - USER_CARD_LEVEL_ORDER.indexOf(b.level)
  );

  if (filterLevel && filterLevel !== 'all') {
    return result.filter((item) => item.level === filterLevel);
  }

  return result;
}

function isBrandStrictlyRestricted(
  activity: Pick<ActivityIndexItem, 'title' | 'card_products' | 'card_brands'>
): boolean {
  const combined = `${activity.title} ${activity.card_products.join(' ')}`;
  if (BRAND_RESTRICTED_TITLE_PATTERNS.some(({ pattern }) => pattern.test(combined))) {
    return true;
  }
  const hasGeneric = activity.card_products.some((p) =>
    GENERIC_PRODUCT_KEYWORDS.some((kw) => p.includes(kw))
  );
  return activity.card_brands.length === 1 && !hasGeneric;
}

function isSingleCardEligible(
  activity: Pick<
    ActivityIndexItem,
    'issuer_code' | 'title' | 'activity_types' | 'card_products' | 'card_brands' | 'target_audience'
  > & { issuer_tier?: string },
  card: UserCard
): { eligible: boolean; reason?: string; source?: MatchSource } {
  const effectiveBrands = getEffectiveCardBrands(card);
  const productsJoined = activity.card_products.join(' ');
  const userCardName = (card.cardName ?? '').trim().toLowerCase();
  const userIsCenturion = userCardName.includes('百夫长');

  // 顶级卡（钻石 / 无限 / 世界之极 / 黑金 / 私行 / 超白金 / 大山白 / 御尊）
  const userIsTopTier =
    card.cardLevel === 'diamond' ||
    VIP_HIGH_KEYWORDS.some((kw) => userCardName.includes(kw.toLowerCase()));

  // 白金及以上（含顶级卡、白金卡、御玺卡、世界卡、百夫长、双应用白金等）
  const userIsHighTier =
    userIsTopTier ||
    card.cardLevel === 'platinum' ||
    PLATINUM_KEYWORDS.some((kw) => userCardName.includes(kw.toLowerCase()));

  const userIsCarOwner =
    card.cardLevel === 'car_owner' ||
    CAR_KEYWORDS.some((kw) => userCardName.includes(kw.toLowerCase()));

  const userIsOverseas =
    card.cardLevel === 'overseas' ||
    OVERSEAS_KEYWORDS.some((kw) => userCardName.includes(kw.toLowerCase()));

  const hasGenericProduct =
    activity.card_products.length === 0 ||
    activity.card_products.some((p) => GENERIC_PRODUCT_KEYWORDS.some((kw) => p.includes(kw)));

  const isNewUserOnly =
    activity.target_audience.length > 0 &&
    activity.target_audience.every((t) => t === '新户');
  if (isNewUserOnly && card.cardLevel !== 'new_user') {
    return { eligible: false };
  }

  // =========================================================================
  // 分支 A：卡组织直接提供的跨行活动（中国银联 / Visa / 万事达 / 美国运通 / JCB）
  // =========================================================================
  if (isCardNetworkActivity(activity)) {
    const requiredBrand = CARD_NETWORK_ISSUER_TO_BRAND[activity.issuer_code];
    const networkName = CARD_NETWORK_LABELS[activity.issuer_code] ?? activity.issuer_code;

    // 1) 持卡必须包含对应卡组织标识
    const hasBrand = requiredBrand
      ? effectiveBrands.includes(requiredBrand)
      : activity.card_brands.some((b) => effectiveBrands.includes(b));
    if (!hasBrand) {
      return { eligible: false };
    }

    // 2) 美国运通百夫长专属礼遇（如 FHR / 百夫长贵宾厅）
    const centurionExclusive =
      activity.card_products.length > 0 &&
      activity.card_products.every((p) => p.includes('百夫长'));
    if (centurionExclusive) {
      if (userIsCenturion || (card.cardLevel === 'diamond' && effectiveBrands.includes('AMEX'))) {
        return {
          eligible: true,
          source: 'network',
          reason: `${networkName}百夫长卡组织专属权益`,
        };
      }
      return { eligible: false };
    }

    // 3) 银联无界 / 数字卡专属活动
    const wujieExclusive =
      activity.card_products.length > 0 &&
      activity.card_products.every((p) => WUJIE_KEYWORDS.some((kw) => p.includes(kw)));
    if (wujieExclusive) {
      if (WUJIE_KEYWORDS.some((kw) => userCardName.includes(kw.toLowerCase()))) {
        return {
          eligible: true,
          source: 'network',
          reason: `${networkName}无界/数字卡组织专属权益`,
        };
      }
      return { eligible: false };
    }

    // 4) 卡组织车主专属（如中国银联车主生活）
    const carExclusive =
      activity.card_products.length > 0 &&
      activity.card_products.every((p) => CAR_KEYWORDS.some((kw) => p.includes(kw)));
    if (carExclusive) {
      if (userIsCarOwner) {
        return {
          eligible: true,
          source: 'network',
          reason: `${networkName}车主卡专属权益`,
        };
      }
      return { eligible: false };
    }

    // 5) 卡组织全系通用个人卡活动（如云闪付有礼乐开花、万事达环球赏/万事网联、Visa精选商户、Amex Offers、JCB日本特选）
    if (hasGenericProduct) {
      return {
        eligible: true,
        source: 'network',
        reason: `卡组织通用权益匹配（${networkName}）`,
      };
    }

    // 6) 卡组织顶级卡专属（如银联钻石卡专属、Visa无限卡专属、万事达世界之极专属、JCB御尊专属）
    //    注意：普通白金卡/普卡不误匹配纯顶级卡专属权益！
    const topTierExclusive =
      activity.card_products.length > 0 &&
      activity.card_products.every((p) =>
        VIP_HIGH_KEYWORDS.some((kw) => p.toLowerCase().includes(kw.toLowerCase()))
      ) &&
      !activity.card_products.some((p) =>
        PLATINUM_KEYWORDS.some((kw) => p.toLowerCase().includes(kw.toLowerCase()))
      );
    if (topTierExclusive) {
      if (userIsTopTier) {
        return {
          eligible: true,
          source: 'network',
          reason: `${networkName}顶级卡组织专属权益`,
        };
      }
      return { eligible: false };
    }

    // 7) 卡组织留学 / 跨境全币种专属（如 Visa 留学/全币种海外学费返现）
    const overseasExclusive =
      activity.card_products.length > 0 &&
      activity.card_products.every((p) => OVERSEAS_KEYWORDS.some((kw) => p.includes(kw)));
    if (overseasExclusive) {
      if (userIsOverseas || userIsHighTier) {
        return {
          eligible: true,
          source: 'network',
          reason: `${networkName}跨境/留学卡专属权益`,
        };
      }
      return { eligible: false };
    }

    // 8) 卡组织白金 / 御玺 / 世界卡及以上高端权益（如银联白金/钻石、Visa白金/御玺/无限、万事达白金/世界/世界之极、运通高端餐饮、JCB白金贵宾厅）
    const requiresPlatinumOrAbove =
      VIP_HIGH_KEYWORDS.some((kw) => productsJoined.toLowerCase().includes(kw.toLowerCase())) ||
      PLATINUM_KEYWORDS.some((kw) => productsJoined.toLowerCase().includes(kw.toLowerCase()));
    if (requiresPlatinumOrAbove) {
      if (userIsHighTier) {
        return {
          eligible: true,
          source: 'network',
          reason: `${networkName}白金/高端卡组织权益匹配`,
        };
      }
      return { eligible: false };
    }

    return {
      eligible: true,
      source: 'network',
      reason: `卡组织权益匹配（${networkName}）`,
    };
  }

  // =========================================================================
  // 分支 B：具体发卡银行提供的活动（发卡行必须一致）
  // =========================================================================
  if (card.bankCode !== activity.issuer_code) {
    return { eligible: false };
  }

  const strictBrand = isBrandStrictlyRestricted(activity);
  if (activity.card_brands.length > 0 && effectiveBrands.length > 0) {
    const brandOverlap = activity.card_brands.some((b) => effectiveBrands.includes(b));
    if (!brandOverlap && (strictBrand || !hasGenericProduct)) {
      return { eligible: false };
    }
  }

  if (card.cardLevel === 'new_user') {
    return {
      eligible: true,
      source: 'issuer',
      reason: isNewUserOnly ? '符合新户办卡/首刷条件' : '核卡后可参与本行通用活动',
    };
  }

  if (userCardName.length >= 2) {
    const exactHit = activity.card_products.some((p) => {
      const lp = p.toLowerCase();
      return (
        lp.includes(userCardName) ||
        userCardName.includes(lp) ||
        (userIsCenturion && lp.includes('百夫长'))
      );
    });
    if (exactHit) {
      return {
        eligible: true,
        source: 'issuer',
        reason: `精准匹配卡种：${card.cardName}`,
      };
    }
  }

  if (hasGenericProduct) {
    return {
      eligible: true,
      source: 'issuer',
      reason: `${card.cardName || USER_CARD_LEVEL_LABELS[card.cardLevel]}适配本行通用活动`,
    };
  }

  const requiresTopVip = VIP_HIGH_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresPlatinum = PLATINUM_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresCar = CAR_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresOverseas = OVERSEAS_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresTravel = TRAVEL_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresCobrand = COBRAND_SPECIFIC_KEYWORDS.some((kw) => productsJoined.includes(kw));

  if (requiresCar) {
    if (userIsCarOwner) {
      return { eligible: true, source: 'issuer', reason: '车主卡专属匹配' };
    }
    return { eligible: false };
  }

  if (requiresOverseas) {
    if (userIsOverseas || userIsHighTier) {
      return { eligible: true, source: 'issuer', reason: '境外 / 跨境卡适配' };
    }
    return { eligible: false };
  }

  if (requiresTravel && !requiresTopVip && !requiresPlatinum) {
    if (card.cardLevel === 'travel' || card.cardLevel === 'cobrand' || userIsHighTier) {
      return { eligible: true, source: 'issuer', reason: '商旅 / 联名卡适配' };
    }
    return { eligible: false };
  }

  if (requiresTopVip || requiresPlatinum) {
    if (userIsHighTier) {
      return {
        eligible: true,
        source: 'issuer',
        reason: `${card.cardName || USER_CARD_LEVEL_LABELS[card.cardLevel]}高端卡适配`,
      };
    }
    return { eligible: false };
  }

  if (requiresCobrand) {
    if (card.cardLevel === 'cobrand' || card.cardLevel === 'travel') {
      return { eligible: true, source: 'issuer', reason: '联名 / 主题卡适配' };
    }
    return { eligible: false };
  }

  return {
    eligible: true,
    source: 'issuer',
    reason: `${USER_CARD_LEVEL_LABELS[card.cardLevel]}适配`,
  };
}

export function matchActivityToCards(
  activity: Pick<
    ActivityIndexItem,
    'issuer_code' | 'title' | 'activity_types' | 'card_products' | 'card_brands' | 'target_audience'
  > & { issuer_tier?: string },
  myCards: UserCard[]
): ActivityCardMatch {
  const matchedCards: UserCard[] = [];
  const reasons: string[] = [];
  const sourceSet = new Set<MatchSource>();

  for (const card of myCards) {
    const res = isSingleCardEligible(activity, card);
    if (res.eligible) {
      matchedCards.push(card);
      if (res.reason) reasons.push(res.reason);
      if (res.source) sourceSet.add(res.source);
    }
  }

  const matchSources = Array.from(sourceSet);
  return {
    matched: matchedCards.length > 0,
    matchedCards,
    reasons,
    matchSources,
    isNetworkMatch: sourceSet.has('network'),
  };
}

export function filterActivitiesByMyCards(
  list: ActivityIndexItem[],
  myCards: UserCard[]
): Array<{ activity: ActivityIndexItem; match: ActivityCardMatch }> {
  if (myCards.length === 0) return [];
  const results: Array<{ activity: ActivityIndexItem; match: ActivityCardMatch }> = [];
  for (const activity of list) {
    const match = matchActivityToCards(activity, myCards);
    if (match.matched) {
      results.push({ activity, match });
    }
  }
  return results;
}

export function getSuggestedCardNames(
  bankCode: string,
  activities: ActivityIndexItem[]
): string[] {
  return getBankCardCatalog(bankCode, activities).map((c) => c.name);
}
