import {
  ActivityIndexItem,
  USER_CARD_LEVEL_LABELS,
  UserCard,
  UserCardLevel,
} from '../types/activity';

export interface BankCardCatalogItem {
  id: string;
  bankCode: string;
  name: string;
  level: UserCardLevel;
  brands: string[];
  aliases?: string[];
}

/**
 * 主流银行旗舰与常见信用卡标准目录（用于精准下拉选择与活动匹配）
 * 未在静态目录中列出的银行卡片，会自动从该行真实活动中的 card_products 合并补齐。
 */
const CURATED_BANK_CARDS: BankCardCatalogItem[] = [
  // 招商银行 CMB
  {
    id: 'CMB-CENTURION-BLACK',
    bankCode: 'CMB',
    name: '百夫长黑金卡',
    level: 'diamond',
    brands: ['AMEX'],
    aliases: ['百夫长', '美国运通百夫长黑金', '黑金卡'],
  },
  {
    id: 'CMB-CENTURION-PLAT',
    bankCode: 'CMB',
    name: '百夫长白金卡',
    level: 'platinum',
    brands: ['AMEX'],
    aliases: ['百夫长', '美国运通百夫长白金', '招行百夫长'],
  },
  {
    id: 'CMB-CLASSIC-PLAT',
    bankCode: 'CMB',
    name: '经典白金卡',
    level: 'platinum',
    brands: ['银联', 'Visa'],
    aliases: ['经典白'],
  },
  {
    id: 'CMB-DIAMOND',
    bankCode: 'CMB',
    name: '钻石信用卡',
    level: 'diamond',
    brands: ['银联'],
    aliases: ['钻石卡'],
  },
  {
    id: 'CMB-INFINITE',
    bankCode: 'CMB',
    name: '无限卡',
    level: 'diamond',
    brands: ['Visa'],
  },
  {
    id: 'CMB-FREE-LIFE-PLAT',
    bankCode: 'CMB',
    name: '自由人生白金卡',
    level: 'platinum',
    brands: ['银联'],
  },
  {
    id: 'CMB-ALL-CURRENCY-PLAT',
    bankCode: 'CMB',
    name: '全币种国际白金卡',
    level: 'platinum',
    brands: ['Visa', 'Mastercard'],
  },
  {
    id: 'CMB-STANDARD',
    bankCode: 'CMB',
    name: '招商银行标准/普金信用卡',
    level: 'standard',
    brands: ['银联'],
    aliases: ['招商银行个人信用卡'],
  },

  // 中国工商银行 ICBC
  {
    id: 'ICBC-GLOBAL-PLUS',
    bankCode: 'ICBC',
    name: '工银环球旅行Plus信用卡',
    level: 'platinum',
    brands: ['Visa', 'Mastercard'],
  },
  {
    id: 'ICBC-STUDY',
    bankCode: 'ICBC',
    name: '工银留学信用卡',
    level: 'cobrand',
    brands: ['Visa', 'Mastercard'],
  },
  {
    id: 'ICBC-STANDARD',
    bankCode: 'ICBC',
    name: '工行个人标准/普金信用卡',
    level: 'standard',
    brands: ['银联'],
    aliases: ['工行个人信用卡'],
  },

  // 中国农业银行 ABC
  {
    id: 'ABC-JINGCUI-PLAT',
    bankCode: 'ABC',
    name: '农行精粹白金卡',
    level: 'platinum',
    brands: ['银联'],
  },
  {
    id: 'ABC-STANDARD',
    bankCode: 'ABC',
    name: '农行个人标准/普金信用卡',
    level: 'standard',
    brands: ['银联'],
    aliases: ['农行个人信用卡'],
  },

  // 中国银行 BOC
  {
    id: 'BOC-MULTI-CURRENCY',
    bankCode: 'BOC',
    name: '中行多币种/全币种国际芯片卡',
    level: 'platinum',
    brands: ['Visa', 'Mastercard', '银联'],
  },
  {
    id: 'BOC-STANDARD',
    bankCode: 'BOC',
    name: '中行个人标准/普金信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 中国建设银行 CCB
  {
    id: 'CCB-FAMILY-PLAT',
    bankCode: 'CCB',
    name: '龙卡家庭挚爱白金卡',
    level: 'platinum',
    brands: ['银联'],
    aliases: ['家庭挚爱'],
  },
  {
    id: 'CCB-MUSE-GLOBAL',
    bankCode: 'CCB',
    name: '龙卡Visa/万事达境外信用卡',
    level: 'platinum',
    brands: ['Visa', 'Mastercard'],
  },
  {
    id: 'CCB-STANDARD',
    bankCode: 'CCB',
    name: '建行龙卡标准信用卡',
    level: 'standard',
    brands: ['银联'],
    aliases: ['建行龙卡信用卡'],
  },

  // 交通银行 BANKCOMM
  {
    id: 'BCM-PLAT',
    bankCode: 'BANKCOMM',
    name: '交行银联白金卡（白麒麟等）',
    level: 'platinum',
    brands: ['银联'],
  },
  {
    id: 'BCM-STANDARD',
    bankCode: 'BANKCOMM',
    name: '交通银行个人标准信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 浦发银行 SPDB
  {
    id: 'SPDB-CAR-UP',
    bankCode: 'SPDB',
    name: '浦发银联车主信用卡',
    level: 'car_owner',
    brands: ['银联'],
  },
  {
    id: 'SPDB-MC',
    bankCode: 'SPDB',
    name: '浦发万事达信用卡',
    level: 'platinum',
    brands: ['Mastercard'],
  },
  {
    id: 'SPDB-AE-PLAT',
    bankCode: 'SPDB',
    name: '浦发美国运通白金卡（AE白）',
    level: 'platinum',
    brands: ['AMEX'],
  },

  // 中信银行 CITICB
  {
    id: 'CITIC-VISA',
    bankCode: 'CITICB',
    name: '中信银行Visa信用卡',
    level: 'platinum',
    brands: ['Visa'],
  },
  {
    id: 'CITIC-STANDARD',
    bankCode: 'CITICB',
    name: '中信银行个人标准信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 光大银行 CEBBANK
  {
    id: 'CEB-VISA-FU',
    bankCode: 'CEBBANK',
    name: '光大Visa福主题信用卡',
    level: 'cobrand',
    brands: ['Visa'],
  },
  {
    id: 'CEB-STANDARD',
    bankCode: 'CEBBANK',
    name: '光大银行个人信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 华夏银行 HXBBANK
  {
    id: 'HXB-SAFARI',
    bankCode: 'HXBBANK',
    name: '华夏美国运通Safari卡',
    level: 'platinum',
    brands: ['AMEX', '银联'],
  },
  {
    id: 'HXB-STANDARD',
    bankCode: 'HXBBANK',
    name: '华夏银行个人信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 民生银行 CMBC
  {
    id: 'CMBC-SAMS',
    bankCode: 'CMBC',
    name: '民生山姆联名信用卡',
    level: 'cobrand',
    brands: ['银联'],
  },
  {
    id: 'CMBC-MC-VISA',
    bankCode: 'CMBC',
    name: '民生万事达/Visa跨境信用卡',
    level: 'platinum',
    brands: ['Mastercard', 'Visa'],
  },
  {
    id: 'CMBC-STANDARD',
    bankCode: 'CMBC',
    name: '民生银行个人标准信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 广发银行 CGB
  {
    id: 'CGB-HUAWEI',
    bankCode: 'CGB',
    name: '广发Huawei Card信用卡',
    level: 'cobrand',
    brands: ['银联'],
  },
  {
    id: 'CGB-U-PLAT',
    bankCode: 'CGB',
    name: '广发U选白金畅享版 / 金卡',
    level: 'platinum',
    brands: ['银联'],
  },

  // 平安银行 PAB
  {
    id: 'PAB-CENTURION',
    bankCode: 'PAB',
    name: '平安美国运通百夫长白金卡',
    level: 'platinum',
    brands: ['AMEX'],
    aliases: ['百夫长', '平安百夫长'],
  },
  {
    id: 'PAB-YUEXIANG-AI',
    bankCode: 'PAB',
    name: '平安悦享白金卡AI生活版',
    level: 'platinum',
    brands: ['银联'],
  },
  {
    id: 'PAB-CAR',
    bankCode: 'PAB',
    name: '平安好车主信用卡',
    level: 'car_owner',
    brands: ['银联'],
  },
  {
    id: 'PAB-STANDARD',
    bankCode: 'PAB',
    name: '平安银行个人标准信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 兴业银行 CIB
  {
    id: 'CIB-XINGYOU-PLAT',
    bankCode: 'CIB',
    name: '兴业行悠白金卡 / 银联双标卡',
    level: 'platinum',
    brands: ['银联'],
  },
  {
    id: 'CIB-STANDARD',
    bankCode: 'CIB',
    name: '兴业银行个人信用卡主卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 浙商银行 CZBANK
  {
    id: 'CZB-HONGLI',
    bankCode: 'CZBANK',
    name: '浙商红利信用卡',
    level: 'cobrand',
    brands: ['银联'],
    aliases: ['红利卡'],
  },
  {
    id: 'CZB-ZJ-TOURISM',
    bankCode: 'CZBANK',
    name: '诗画浙江文旅联名信用卡',
    level: 'cobrand',
    brands: ['银联'],
  },
  {
    id: 'CZB-STANDARD',
    bankCode: 'CZBANK',
    name: '浙商银行个人标准/白金信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 浙江农商联合银行 ZJRCU
  {
    id: 'ZJRCU-FENGSHOU',
    bankCode: 'ZJRCU',
    name: '丰收信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 杭州银行 HZBANK
  {
    id: 'HZB-CAR-AMEX',
    bankCode: 'HZBANK',
    name: '杭州银行车主卡 / 美国运通联名卡',
    level: 'car_owner',
    brands: ['银联', 'AMEX'],
  },
  {
    id: 'HZB-STANDARD',
    bankCode: 'HZBANK',
    name: '杭州银行个人标准/白金信用卡',
    level: 'standard',
    brands: ['银联'],
  },

  // 宁波银行 NBCB
  {
    id: 'NBCB-AMEX-RED',
    bankCode: 'NBCB',
    name: '美国运通耀红卡 / 悦蓝卡',
    level: 'cobrand',
    brands: ['AMEX', '银联'],
  },
  {
    id: 'NBCB-ELITE-PLAT',
    bankCode: 'NBCB',
    name: '宁波银行菁英白金卡',
    level: 'platinum',
    brands: ['银联', 'Visa'],
  },
];

const VIP_HIGH_KEYWORDS = ['钻石', '无限', '黑金', '百夫长', '私行', '卓越理财'];
const PLATINUM_KEYWORDS = ['白金', '经典白', '自由人生', '行悠白', '悦享白', '菁英白', 'Safari', '臻程'];
const CAR_KEYWORDS = ['车主', '乐驾', '汽车卡', '好车主'];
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
  if (CAR_KEYWORDS.some((k) => product.includes(k))) return 'car_owner';
  if (VIP_HIGH_KEYWORDS.some((k) => product.includes(k))) return 'diamond';
  if (PLATINUM_KEYWORDS.some((k) => product.includes(k))) return 'platinum';
  if (COBRAND_SPECIFIC_KEYWORDS.some((k) => product.includes(k))) return 'cobrand';
  return 'standard';
}

/**
 * 获取某家银行的完整可选卡种列表（合并标准旗舰卡目录 + 该行真实活动中的具体卡种），
 * 供「添加银行卡」下拉选择，确保所选卡片与活动精准匹配。
 */
export function getBankCardCatalog(
  bankCode: string,
  activities: ActivityIndexItem[],
  filterLevel?: UserCardLevel | 'all'
): BankCardCatalogItem[] {
  const result: BankCardCatalogItem[] = [];
  const seenNames = new Set<string>();

  for (const item of CURATED_BANK_CARDS) {
    if (item.bankCode !== bankCode) continue;
    result.push(item);
    seenNames.add(item.name.toLowerCase());
  }

  // Dynamically merge any card products found in this bank's real activities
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

  // Always guarantee at least a bank-wide general card option
  if (result.length === 0) {
    result.push({
      id: `${bankCode}-GENERAL`,
      bankCode,
      name: '本行个人标准信用卡（通用）',
      level: 'standard',
      brands: ['银联'],
    });
  }

  if (filterLevel && filterLevel !== 'all') {
    const filtered = result.filter((item) => item.level === filterLevel);
    return filtered.length > 0 ? filtered : result;
  }

  return result;
}

/**
 * 判断活动是否显式限定了特定卡组织（例如“仅限Visa境外”“62开头银联”“万事达境外”）
 */
function isBrandStrictlyRestricted(
  activity: Pick<ActivityIndexItem, 'title' | 'card_products' | 'card_brands'>
): boolean {
  const combined = `${activity.title} ${activity.card_products.join(' ')}`;
  if (BRAND_RESTRICTED_TITLE_PATTERNS.some(({ pattern }) => pattern.test(combined))) {
    return true;
  }
  // 如果仅标注单一卡组织且非通用全行活动，则按卡组织严格匹配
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

  // 判断活动是否为“全行通用个人信用卡活动”（如周三5折、鲤迎新年、天天返现等）
  const hasGenericProduct =
    activity.card_products.length === 0 ||
    activity.card_products.some((p) => GENERIC_PRODUCT_KEYWORDS.some((kw) => p.includes(kw)));

  // 2. 新户专属活动判定：若活动仅限新户，仅当用户标记“新户 / 拟申办”时匹配
  const isNewUserOnly =
    activity.target_audience.length > 0 &&
    activity.target_audience.every((t) => t === '新户');
  if (isNewUserOnly && card.cardLevel !== 'new_user') {
    return { eligible: false };
  }

  // 3. 卡组织匹配规则：
  //    - 若活动属于「全行通用个人信用卡活动」且未显式限定单一卡组织（如招行周三5折、鲤迎新年），
  //      则本行任意卡组织（含 AMEX 百夫长 / Visa / 银联 / Mastercard）均适配！
  //    - 若活动显式限定了卡组织（如 Visa 境外返现、万事达境外、62 开头银联），须卡组织存在交集。
  const strictBrand = isBrandStrictlyRestricted(activity);
  if (activity.card_brands.length > 0 && card.cardBrands.length > 0) {
    const brandOverlap = activity.card_brands.some((b) => card.cardBrands.includes(b));
    if (!brandOverlap && (strictBrand || !hasGenericProduct)) {
      return { eligible: false };
    }
  }

  // 4. 用户标记“新户 / 拟申办”：适配新户礼及全行通用活动
  if (card.cardLevel === 'new_user') {
    return {
      eligible: true,
      reason: isNewUserOnly ? '符合新户办卡/首刷条件' : '核卡后可参与本行通用活动',
    };
  }

  // 5. 具体卡名精准命中（支持“百夫长”命中“百夫长黑金卡 / 平安美国运通百夫长白金卡”等）
  const userIsCenturion = userCardName.includes('百夫长');
  if (userCardName.length >= 2) {
    const exactHit = activity.card_products.some((p) => {
      const lp = p.toLowerCase();
      return lp.includes(userCardName) || userCardName.includes(lp) || (userIsCenturion && lp.includes('百夫长'));
    });
    if (exactHit) {
      return {
        eligible: true,
        reason: `精准匹配卡种：${card.cardName}`,
      };
    }
  }

  // 6. 全行通用个人信用卡活动：该行普金/白金/钻石/黑金/百夫长/车主/联名卡全部向下兼容适配！
  if (hasGenericProduct) {
    return {
      eligible: true,
      reason: `${card.cardName || USER_CARD_LEVEL_LABELS[card.cardLevel]}适配本行通用活动`,
    };
  }

  // 7. 专属卡种 / 高端卡等级向下兼容匹配：
  //    - 钻石/无限/黑金/百夫长 -> 兼容高端卡、白金卡及通用活动
  //    - 白金卡（含百夫长白金） -> 兼容白金/高端礼遇活动及通用活动
  const requiresTopVip = VIP_HIGH_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresPlatinum = PLATINUM_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresCar = CAR_KEYWORDS.some((kw) => productsJoined.includes(kw));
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
    if (card.cardLevel === 'cobrand') {
      return { eligible: true, reason: '联名 / 主题卡适配' };
    }
    return { eligible: false };
  }

  return {
    eligible: true,
    reason: `${USER_CARD_LEVEL_LABELS[card.cardLevel]}适配`,
  };
}

/**
 * 判断某活动是否适配用户的持卡清单
 */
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

/**
 * 根据用户银行卡清单筛选出适合参加的活动列表
 */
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

/**
 * 保留兼容函数：返回某家银行的推荐卡种名称列表
 */
export function getSuggestedCardNames(
  bankCode: string,
  activities: ActivityIndexItem[]
): string[] {
  return getBankCardCatalog(bankCode, activities).map((c) => c.name);
}
