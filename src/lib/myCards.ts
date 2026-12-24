import {
  ActivityIndexItem,
  USER_CARD_LEVEL_LABELS,
  UserCard,
} from '../types/activity';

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

export interface ActivityCardMatch {
  matched: boolean;
  matchedCards: UserCard[];
  reasons: string[];
}

function isSingleCardEligible(
  activity: Pick<
    ActivityIndexItem,
    'issuer_code' | 'activity_types' | 'card_products' | 'card_brands' | 'target_audience'
  >,
  card: UserCard
): { eligible: boolean; reason?: string } {
  // 1. 发卡行必须一致
  if (card.bankCode !== activity.issuer_code) {
    return { eligible: false };
  }

  // 2. 卡组织匹配（若活动限定了卡组织且用户卡片填写了卡组织，须存在交集）
  if (activity.card_brands.length > 0 && card.cardBrands.length > 0) {
    const brandOverlap = activity.card_brands.some((b) => card.cardBrands.includes(b));
    if (!brandOverlap) {
      return { eligible: false };
    }
  }

  const productsJoined = activity.card_products.join(' ');
  const userCardName = (card.cardName ?? '').trim().toLowerCase();

  // 3. 若用户填写了具体卡名且与活动适用卡种直接命中，优先判定匹配
  if (
    userCardName.length >= 2 &&
    activity.card_products.some((p) => p.toLowerCase().includes(userCardName))
  ) {
    return {
      eligible: true,
      reason: `精准命中卡种：${card.cardName}`,
    };
  }

  // 4. 新户专属活动判定：若活动仅限新户，仅当用户标记“新户 / 拟申办”时匹配
  const isNewUserOnly =
    activity.target_audience.length > 0 &&
    activity.target_audience.every((t) => t === '新户');
  if (isNewUserOnly && card.cardLevel !== 'new_user') {
    return { eligible: false };
  }

  // 若用户选择“新户 / 拟申办”，新户活动与通用活动均适配
  if (card.cardLevel === 'new_user') {
    return {
      eligible: true,
      reason: isNewUserOnly ? '符合新户办卡/首刷条件' : '核卡后可参与通用活动',
    };
  }

  // 5. 若活动包含通用信用卡说明，则该行任一持卡（卡组织符合）均可参与
  const hasGenericProduct =
    activity.card_products.length === 0 ||
    activity.card_products.some((p) => GENERIC_PRODUCT_KEYWORDS.some((kw) => p.includes(kw)));

  // 检查是否属于特定高端/车主/主题联名专属活动
  const requiresTopVip = VIP_HIGH_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresPlatinum = PLATINUM_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresCar = CAR_KEYWORDS.some((kw) => productsJoined.includes(kw));
  const requiresCobrand = COBRAND_SPECIFIC_KEYWORDS.some((kw) => productsJoined.includes(kw));

  if (requiresCar && !hasGenericProduct) {
    if (
      card.cardLevel === 'car_owner' ||
      CAR_KEYWORDS.some((kw) => userCardName.includes(kw.toLowerCase()))
    ) {
      return { eligible: true, reason: '车主卡专属匹配' };
    }
    return { eligible: false };
  }

  if (requiresTopVip && !requiresPlatinum && !hasGenericProduct) {
    if (card.cardLevel === 'diamond') {
      return { eligible: true, reason: '高端卡等级匹配' };
    }
    return { eligible: false };
  }

  if ((requiresPlatinum || requiresTopVip) && !hasGenericProduct) {
    if (card.cardLevel === 'platinum' || card.cardLevel === 'diamond') {
      return { eligible: true, reason: `${USER_CARD_LEVEL_LABELS[card.cardLevel]}适配` };
    }
    return { eligible: false };
  }

  if (requiresCobrand && !hasGenericProduct) {
    if (card.cardLevel === 'cobrand') {
      return { eligible: true, reason: '联名 / 主题卡适配' };
    }
    return { eligible: false };
  }

  return {
    eligible: true,
    reason: `${USER_CARD_LEVEL_LABELS[card.cardLevel]}通用适配`,
  };
}

/**
 * 判断某活动是否适配用户的持卡清单
 */
export function matchActivityToCards(
  activity: Pick<
    ActivityIndexItem,
    'issuer_code' | 'activity_types' | 'card_products' | 'card_brands' | 'target_audience'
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
 * 提取某家银行在真实活动中出现过的具体卡种名称（作为添加卡片时的快捷建议）
 */
export function getSuggestedCardNames(
  bankCode: string,
  activities: ActivityIndexItem[]
): string[] {
  const seen = new Set<string>();
  for (const act of activities) {
    if (act.issuer_code !== bankCode) continue;
    for (const p of act.card_products) {
      if (p.length >= 2 && p.length <= 20) {
        seen.add(p);
      }
    }
  }
  return Array.from(seen).slice(0, 8);
}
