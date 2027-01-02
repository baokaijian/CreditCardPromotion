import { BankCardCatalogItem, CURATED_BANK_CARDS } from '../data/bankCardsCatalog';
import {
  ActivityIndexItem,
  USER_CARD_LEVEL_LABELS,
  USER_CARD_LEVEL_ORDER,
  UserCard,
  UserCardLevel,
} from '../types/activity';

export type { BankCardCatalogItem };

const VIP_HIGH_KEYWORDS = ['钻石', '无限', '黑金', '百夫长', '私行', '卓越理财', '超白金', '大山白'];
const PLATINUM_KEYWORDS = ['白金', '经典白', '自由人生', '行悠白', '悦享白', '菁英白', 'Safari', '臻程', '精粹白', '白麒麟', 'AE白', '鼎致'];
const CAR_KEYWORDS = ['车主', '乐驾', '汽车卡', '好车主', '爱车', '车车', '奕驾', '爱驾'];
const TRAVEL_KEYWORDS = ['国航', '东航', '南航', '海航', '厦航', '航司', '酒店', '万豪', 'IHG', '香格里拉', '携程', '商旅', '文旅'];
const OVERSEAS_KEYWORDS = ['全币种', '多币种', '留学', '环球', '跨境', '卓隽', 'MUSE', '海淘'];
const YOUTH_KEYWORDS = ['青春', '年轻', '校园', 'YOUNG', '女性', '女人花', '真情', '妈妈', '蜜卡', '颜卡', '星座'];
const OFFICIAL_KEYWORDS = ['公务卡'];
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
  '全币种',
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

export interface ActivityCardMatch {
  matched: boolean;
  matchedCards: UserCard[];
  reasons: string[];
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

/**
 * 获取某家银行的完整可选卡种列表：
 * 1. 包含该行所有精选旗舰卡（CURATED_BANK_CARDS）
 * 2. 动态合并该行真实活动中出现的具体卡种
 * 3. 自动补齐全部 10 类标准卡型（确保每家银行下拉菜单都覆盖全部卡类型，不再需要用户手动输入！）
 */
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

  // Merge card products appearing in real activities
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

  // Ensure EVERY bank dropdown covers ALL 10 card types!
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

  // Sort by standard level order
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
  >,
  card: UserCard
): { eligible: boolean; reason?: string } {
  // 1. 发卡行必须一致
  if (card.bankCode !== activity.issuer_code) {
    return { eligible: false };
  }

  const productsJoined = activity.card_products.join(' ');
  const userCardName = (card.cardName ?? '').trim().toLowerCase();

  const hasGenericProduct =
    activity.card_products.length === 0 ||
    activity.card_products.some((p) => GENERIC_PRODUCT_KEYWORDS.some((kw) => p.includes(kw)));

  // 2. 新户专属活动判定
  const isNewUserOnly =
    activity.target_audience.length > 0 &&
    activity.target_audience.every((t) => t === '新户');
  if (isNewUserOnly && card.cardLevel !== 'new_user') {
    return { eligible: false };
  }

  // 3. 卡组织匹配规则（全行通用活动向下兼容全部卡组织；显式限定卡组织时严格交集）
  const strictBrand = isBrandStrictlyRestricted(activity);
  if (activity.card_brands.length > 0 && card.cardBrands.length > 0) {
    const brandOverlap = activity.card_brands.some((b) => card.cardBrands.includes(b));
    if (!brandOverlap && (strictBrand || !hasGenericProduct)) {
      return { eligible: false };
    }
  }

  // 4. 新户/拟申办
  if (card.cardLevel === 'new_user') {
    return {
      eligible: true,
      reason: isNewUserOnly ? '符合新户办卡/首刷条件' : '核卡后可参与本行通用活动',
    };
  }

  // 5. 具体卡名精准命中（含百夫长等别名）
  const userIsCenturion = userCardName.includes('百夫长');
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
        reason: `精准匹配卡种：${card.cardName}`,
      };
    }
  }

  // 6. 全行通用个人信用卡活动：本行全部持卡类型向下兼容适配
  if (hasGenericProduct) {
    return {
      eligible: true,
      reason: `${card.cardName || USER_CARD_LEVEL_LABELS[card.cardLevel]}适配本行通用活动`,
    };
  }

  // 7. 专属卡种 / 等级匹配（高端卡向下兼容白金与通用活动）
  const requiresTopVip = VIP_HIGH_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresPlatinum = PLATINUM_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresCar = CAR_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresOverseas = OVERSEAS_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresTravel = TRAVEL_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresCobrand = COBRAND_SPECIFIC_KEYWORDS.some((kw) => productsJoined.includes(kw));

  const userIsHighTier =
    card.cardLevel === 'diamond' ||
    card.cardLevel === 'platinum' ||
    userIsCenturion ||
    VIP_HIGH_KEYWORDS.some((kw) => userCardName.includes(kw.toLowerCase()));

  if (requiresCar) {
    if (
      card.cardLevel === 'car_owner' ||
      CAR_KEYWORDS.some((kw) => userCardName.includes(kw.toLowerCase()))
    ) {
      return { eligible: true, reason: '车主卡专属匹配' };
    }
    return { eligible: false };
  }

  if (requiresOverseas) {
    if (card.cardLevel === 'overseas' || userIsHighTier) {
      return { eligible: true, reason: '境外 / 跨境卡适配' };
    }
    return { eligible: false };
  }

  if (requiresTravel && !requiresTopVip && !requiresPlatinum) {
    if (card.cardLevel === 'travel' || card.cardLevel === 'cobrand' || userIsHighTier) {
      return { eligible: true, reason: '商旅 / 联名卡适配' };
    }
    return { eligible: false };
  }

  if (requiresTopVip || requiresPlatinum) {
    if (userIsHighTier) {
      return {
        eligible: true,
        reason: `${card.cardName || USER_CARD_LEVEL_LABELS[card.cardLevel]}高端卡适配`,
      };
    }
    return { eligible: false };
  }

  if (requiresCobrand) {
    if (card.cardLevel === 'cobrand' || card.cardLevel === 'travel') {
      return { eligible: true, reason: '联名 / 主题卡适配' };
    }
    return { eligible: false };
  }

  return {
    eligible: true,
    reason: `${USER_CARD_LEVEL_LABELS[card.cardLevel]}适配`,
  };
}

export function matchActivityToCards(
  activity: Pick<
    ActivityIndexItem,
    'issuer_code' | 'title' | 'activity_types' | 'card_products' | 'card_brands' | 'target_audience'
  >,
  myCards: UserCard[]
): ActivityCardMatch {
  const matchedCards: UserCard[] = [];
  const reasons: string[] = [];

  for (const card of myCards) {
    const res = isSingleCardEligible(activity, card);
    if (res.eligible) {
      matchedCards.push(card);
      if (res.reason) reasons.push(res.reason);
    }
  }

  return {
    matched: matchedCards.length > 0,
    matchedCards,
    reasons,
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
