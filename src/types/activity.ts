import { z } from 'zod';

export type IssuerTier = 'T1' | 'T2' | 'T3' | 'T4' | 'NETWORK';
export type AreaScope = 'national' | 'province' | 'city' | 'branch' | 'online';
export type ActivityStatus = 'upcoming' | 'active' | 'ending_soon' | 'ended';
export type RegionView = 'national' | 'national_only' | 'zj_excl_nb' | 'zj_all';
export type SourceChannel = 'official' | 'community' | 'split';
export type ViewMode = 'banks' | 'my_cards' | 'list' | 'matrix' | 'charts' | 'timeline' | 'community';
export type CommunityPlatform = 'flyert' | 'smzdm' | '51credit' | 'cardholder';
export type CommunityCategory =
  | 'targeted'
  | 'stacking'
  | 'points_mileage'
  | 'overseas_pay'
  | 'retention_benefit'
  | 'alert';
export type CommunityHeatLevel = 'hot' | 'verified_tip' | 'targeted_only';
export type SortKey = 'default' | 'score_desc' | 'score_asc' | 'end_asc' | 'start_desc' | 'updated_desc';
export type TimePreset = 'all' | 'today' | 'week' | 'month' | 'quarter' | 'custom';

export type ActivityGroupKey =
  | 'acquisition'
  | 'consumption'
  | 'points'
  | 'credit'
  | 'benefit'
  | 'scene'
  | 'festival'
  | 'other';

export type ActivityType =
  | 'new_card'
  | 'first_spend'
  | 'referral'
  | 'cashback'
  | 'threshold_reduction'
  | 'merchant'
  | 'online'
  | 'points_multiplier'
  | 'points_exchange'
  | 'installment'
  | 'bill'
  | 'cash_advance'
  | 'lounge'
  | 'travel'
  | 'health'
  | 'insurance'
  | 'other_benefit'
  | 'dining'
  | 'fuel'
  | 'supermarket'
  | 'transport'
  | 'overseas'
  | 'entertainment'
  | 'festival'
  | 'lottery'
  | 'other';

export interface Benefit {
  type: 'cashback' | 'discount' | 'points' | 'gift' | 'fee_waiver' | 'service';
  cashback_rate?: number | null;
  discount_rate?: number | null;
  cap_amount?: number | null;
  cap_period?: 'per_txn' | 'per_month' | 'per_year' | null;
  threshold_amount?: number | null;
  points_multiplier?: number | null;
  installment_fee_rate?: number | null;
  gift_value_est?: number | null;
  benefit_score: number | null;
}

export interface ActivitySource {
  name: string;
  url: string;
  published_at: string;
  snapshot_path?: string | null;
  is_primary: boolean;
}

export interface ActivityConfidence {
  level: 'A' | 'B' | 'C';
  verified: boolean;
  verified_at?: string | null;
}

export interface Activity {
  id: string;
  issuer_code: string;
  issuer_name: string;
  issuer_tier: IssuerTier;
  title: string;
  title_raw?: string | null;
  activity_types: ActivityType[];
  card_products: string[];
  card_brands: string[];
  target_audience: string[];
  area_scope: AreaScope;
  area_codes: string[];
  exclude_area_codes: string[];
  start_date: string;
  end_date: string;
  is_long_term: boolean;
  status: ActivityStatus;
  is_new?: boolean;
  summary: string;
  benefit: Benefit;
  threshold?: Record<string, number | string> | null;
  participate_steps: string[];
  limit_note?: string | null;
  channel: string[];
  sources: ActivitySource[];
  confidence: ActivityConfidence;
  tags: string[];
  raw_text?: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface ActivityIndexItem {
  id: string;
  issuer_code: string;
  issuer_name: string;
  issuer_tier: IssuerTier;
  title: string;
  summary: string;
  activity_types: ActivityType[];
  card_products: string[];
  card_brands: string[];
  target_audience: string[];
  area_scope: AreaScope;
  area_codes: string[];
  exclude_area_codes: string[];
  start_date: string;
  end_date: string;
  is_long_term: boolean;
  status: ActivityStatus;
  is_new?: boolean;
  benefit: Benefit;
  channel: string[];
  confidence: ActivityConfidence;
  sources_count: number;
  primary_source_url: string;
  tags: string[];
  created_at: string;
  updated_at: string;
  version: number;
}

export interface Bank {
  code: string;
  name: string;
  short_name: string;
  tier: IssuerTier;
  group: string;
  region: string;
  color: string;
  active: boolean;
  official_url?: string;
  app_name?: string;
  app_scheme?: string;
  fallback_scheme?: string;
  app_store_url?: string;
}

export interface DailySyncRecord {
  last_run_at: string;
  newly_added_ids: string[];
  newly_offline_ids: string[];
  total_offline_count: number;
  checked_sources: number;
  reachable_sources: number;
  auto_discovered_count?: number;
  pending_review_added_count?: number;
  pending_review_count?: number;
  expired_skipped_count?: number;
}

export interface CommunityActivity {
  id: string;
  issuer_code: string;
  issuer_name: string;
  issuer_tier: IssuerTier;
  title: string;
  source_platform: CommunityPlatform;
  source_board: string;
  source_url: string;
  category: CommunityCategory;
  heat_level: CommunityHeatLevel;
  card_products: string[];
  card_brands: string[];
  start_date: string;
  end_date: string;
  is_long_term: boolean;
  status: ActivityStatus;
  summary: string;
  entry_path: string;
  community_feedback: string;
  tags: string[];
  reported_at: string;
  updated_at: string;
  is_local_user_note?: boolean;
}

export const COMMUNITY_PLATFORM_LABELS: Record<CommunityPlatform, string> = {
  flyert: '飞客茶馆',
  smzdm: '什么值得买',
  '51credit': '我爱卡社区',
  cardholder: '卡友实测',
};

export const COMMUNITY_CATEGORY_LABELS: Record<CommunityCategory, string> = {
  targeted: '特邀 / 受邀活动',
  stacking: '隐藏 / 叠加玩法',
  points_mileage: '积分 / 里程攻略',
  overseas_pay: '境外 / 支付实测',
  retention_benefit: '挽留 / 权益实测',
  alert: '规则变动 / 避坑',
};

export const COMMUNITY_HEAT_LABELS: Record<CommunityHeatLevel, string> = {
  hot: '社区高热',
  verified_tip: '肉测稳定',
  targeted_only: '限特邀 / 部分人可见',
};

export interface DataManifest {
  version: string;
  generated_at: string;
  last_updated: string;
  mock: boolean;
  total_activities: number;
  active_activities: number;
  new_activities_count?: number;
  offline_activities_count?: number;
  pending_review_count?: number;
  community_activities_count?: number;
  community_total_count?: number;
  duplicates_merged: number;
  shards: string[];
  coverage: {
    T1: { covered: number; total: number };
    T2: { covered: number; total: number };
    T3: { covered: number; total: number };
  };
  validation: {
    passed: boolean;
    errors: number;
    verified_ratio: number;
  };
  daily_sync?: DailySyncRecord;
}

export type UserCardLevel =
  | 'diamond'
  | 'platinum'
  | 'standard'
  | 'car_owner'
  | 'travel'
  | 'overseas'
  | 'cobrand'
  | 'youth'
  | 'official'
  | 'new_user';

export interface UserCard {
  id: string;
  bankCode: string;
  cardLevel: UserCardLevel;
  cardBrands: string[];
  cardName?: string;
  createdAt: string;
}

export const USER_CARD_LEVEL_LABELS: Record<UserCardLevel, string> = {
  diamond: '钻石 / 无限 / 黑金',
  platinum: '白金卡',
  standard: '标准 / 普金卡',
  car_owner: '车主卡',
  travel: '商旅 / 航司 / 酒店卡',
  overseas: '境外 / 全币种 / 留学卡',
  cobrand: '电商 / 商超 / 文旅联名卡',
  youth: '年轻 / 校园 / 女性主题卡',
  official: '公务卡',
  new_user: '新户 / 拟申办',
};

export const USER_CARD_LEVEL_ORDER: UserCardLevel[] = [
  'diamond',
  'platinum',
  'travel',
  'overseas',
  'car_owner',
  'cobrand',
  'youth',
  'standard',
  'official',
  'new_user',
];

export const CARD_BRAND_OPTIONS = ['银联', 'Visa', 'Mastercard', 'AMEX', 'JCB', '大来'] as const;

export interface FilterCriteria {
  banks: string[];
  types: ActivityType[];
  statuses: ActivityStatus[];
  timePreset: TimePreset;
  dateFrom: string;
  dateTo: string;
  minScore: number;
  search: string;
  onlyNew?: boolean;
}

export const ACTIVITY_GROUPS: Array<{
  key: ActivityGroupKey;
  label: string;
  types: ActivityType[];
}> = [
  { key: 'acquisition', label: '获客', types: ['new_card', 'first_spend', 'referral'] },
  { key: 'consumption', label: '消费', types: ['cashback', 'threshold_reduction', 'merchant', 'online'] },
  { key: 'points', label: '积分', types: ['points_multiplier', 'points_exchange'] },
  { key: 'credit', label: '信贷', types: ['installment', 'bill', 'cash_advance'] },
  { key: 'benefit', label: '权益', types: ['lounge', 'travel', 'health', 'insurance', 'other_benefit'] },
  { key: 'scene', label: '场景', types: ['dining', 'fuel', 'supermarket', 'transport', 'overseas', 'entertainment'] },
  { key: 'festival', label: '节日抽奖', types: ['festival', 'lottery'] },
  { key: 'other', label: '其他', types: ['other'] },
];

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  new_card: '新户开卡礼',
  first_spend: '首刷礼',
  referral: '推荐办卡',
  cashback: '消费返现',
  threshold_reduction: '满减/立减',
  merchant: '商户专属优惠',
  online: '线上支付优惠',
  points_multiplier: '多倍积分',
  points_exchange: '积分兑换/抽奖',
  installment: '分期优惠',
  bill: '账单/还款优惠',
  cash_advance: '取现优惠',
  lounge: '机场/高铁贵宾厅',
  travel: '酒店/接送机/旅游',
  health: '医疗/体检',
  insurance: '保险权益',
  other_benefit: '其他权益',
  dining: '餐饮',
  fuel: '加油/充电',
  supermarket: '商超',
  transport: '出行',
  overseas: '境外/海淘',
  entertainment: '观影/娱乐',
  festival: '节日/生日',
  lottery: '抽奖活动',
  other: '其他',
};

export const ACTIVITY_TYPE_TO_GROUP: Record<ActivityType, ActivityGroupKey> = {
  new_card: 'acquisition',
  first_spend: 'acquisition',
  referral: 'acquisition',
  cashback: 'consumption',
  threshold_reduction: 'consumption',
  merchant: 'consumption',
  online: 'consumption',
  points_multiplier: 'points',
  points_exchange: 'points',
  installment: 'credit',
  bill: 'credit',
  cash_advance: 'credit',
  lounge: 'benefit',
  travel: 'benefit',
  health: 'benefit',
  insurance: 'benefit',
  other_benefit: 'benefit',
  dining: 'scene',
  fuel: 'scene',
  supermarket: 'scene',
  transport: 'scene',
  overseas: 'scene',
  entertainment: 'scene',
  festival: 'festival',
  lottery: 'festival',
  other: 'other',
};

export const STATUS_LABELS: Record<ActivityStatus, string> = {
  active: '进行中',
  ending_soon: '即将结束',
  upcoming: '即将开始',
  ended: '已结束',
};

export const CHANNEL_LABELS: Record<string, string> = {
  official_site: '信用卡官网',
  app: '手机银行 / App',
  wechat: '官方微信公众号',
  offline: '线下网点 / 商户',
  unionpay: '云闪付',
};

export const BENEFIT_TYPE_LABELS: Record<Benefit['type'], string> = {
  cashback: '消费返现',
  discount: '立减 / 折扣',
  points: '积分奖励',
  gift: '达标礼遇 / 刷卡金',
  fee_waiver: '费率减免',
  service: '非数值权益服务',
};

export const CAP_PERIOD_LABELS: Record<string, string> = {
  per_txn: '单笔',
  per_month: '每月',
  per_year: '每年',
};

export const CONFIDENCE_LABELS: Record<'A' | 'B' | 'C', { label: string; desc: string }> = {
  A: { label: '已核实', desc: '官方原文 + 人工复核' },
  B: { label: '待复核', desc: '官方原文，待人工复核' },
  C: { label: '待确认', desc: '第三方线索，待官方佐证' },
};

export const AREA_LABELS: Record<string, string> = {
  '330000': '浙江省',
  '330100': '杭州市',
  '330200': '宁波市',
  '330300': '温州市',
  '330400': '嘉兴市',
  '330500': '湖州市',
  '330600': '绍兴市',
  '330700': '金华市',
  '330800': '衢州市',
  '330900': '舟山市',
  '331000': '台州市',
  '331100': '丽水市',
  '110000': '北京市',
  '310000': '上海市',
  '320000': '江苏省',
  '320100': '南京市',
  '440000': '广东省',
  '440100': '广州市',
  '440300': '深圳市',
  '510000': '四川省',
};

export const REGION_VIEW_LABELS: Record<RegionView, string> = {
  national: '全国',
  national_only: '仅全国活动',
  zj_excl_nb: '浙江 · 不含宁波',
  zj_all: '浙江全省',
};

export function getPrimaryGroup(activity: Pick<ActivityIndexItem, 'activity_types'>): ActivityGroupKey {
  const first = activity.activity_types[0];
  return first ? ACTIVITY_TYPE_TO_GROUP[first] ?? 'other' : 'other';
}

// Runtime Zod schemas for static JSON validation
export const BenefitSchema = z.object({
  type: z.enum(['cashback', 'discount', 'points', 'gift', 'fee_waiver', 'service']),
  cashback_rate: z.number().nullable().optional(),
  discount_rate: z.number().nullable().optional(),
  cap_amount: z.number().nullable().optional(),
  cap_period: z.enum(['per_txn', 'per_month', 'per_year']).nullable().optional(),
  threshold_amount: z.number().nullable().optional(),
  points_multiplier: z.number().nullable().optional(),
  installment_fee_rate: z.number().nullable().optional(),
  gift_value_est: z.number().nullable().optional(),
  benefit_score: z.number().min(0).max(100).nullable(),
});

export const ActivitySourceSchema = z.object({
  name: z.string(),
  url: z.string(),
  published_at: z.string(),
  snapshot_path: z.string().nullable().optional(),
  is_primary: z.boolean(),
});

export const ConfidenceSchema = z.object({
  level: z.enum(['A', 'B', 'C']),
  verified: z.boolean(),
  verified_at: z.string().nullable().optional(),
});

const ActivityTypeEnum = z.enum([
  'new_card',
  'first_spend',
  'referral',
  'cashback',
  'threshold_reduction',
  'merchant',
  'online',
  'points_multiplier',
  'points_exchange',
  'installment',
  'bill',
  'cash_advance',
  'lounge',
  'travel',
  'health',
  'insurance',
  'other_benefit',
  'dining',
  'fuel',
  'supermarket',
  'transport',
  'overseas',
  'entertainment',
  'festival',
  'lottery',
  'other',
]);

export const ActivityIndexItemSchema = z.object({
  id: z.string(),
  issuer_code: z.string(),
  issuer_name: z.string(),
  issuer_tier: z.enum(['T1', 'T2', 'T3', 'T4', 'NETWORK']),
  title: z.string(),
  summary: z.string(),
  activity_types: z.array(ActivityTypeEnum).min(1),
  card_products: z.array(z.string()),
  card_brands: z.array(z.string()),
  target_audience: z.array(z.string()),
  area_scope: z.enum(['national', 'province', 'city', 'branch', 'online']),
  area_codes: z.array(z.string()),
  exclude_area_codes: z.array(z.string()),
  start_date: z.string(),
  end_date: z.string(),
  is_long_term: z.boolean(),
  status: z.enum(['upcoming', 'active', 'ending_soon', 'ended']),
  is_new: z.boolean().optional().default(false),
  benefit: BenefitSchema,
  channel: z.array(z.string()),
  confidence: ConfidenceSchema,
  sources_count: z.number(),
  primary_source_url: z.string(),
  tags: z.array(z.string()),
  created_at: z.string(),
  updated_at: z.string(),
  version: z.number(),
});

export const ActivitySchema = z.object({
  id: z.string(),
  issuer_code: z.string(),
  issuer_name: z.string(),
  issuer_tier: z.enum(['T1', 'T2', 'T3', 'T4', 'NETWORK']),
  title: z.string(),
  title_raw: z.string().nullable().optional(),
  activity_types: z.array(ActivityTypeEnum).min(1),
  card_products: z.array(z.string()),
  card_brands: z.array(z.string()),
  target_audience: z.array(z.string()),
  area_scope: z.enum(['national', 'province', 'city', 'branch', 'online']),
  area_codes: z.array(z.string()),
  exclude_area_codes: z.array(z.string()),
  start_date: z.string(),
  end_date: z.string(),
  is_long_term: z.boolean(),
  status: z.enum(['upcoming', 'active', 'ending_soon', 'ended']),
  is_new: z.boolean().optional().default(false),
  summary: z.string(),
  benefit: BenefitSchema,
  threshold: z.record(z.union([z.number(), z.string()])).nullable().optional(),
  participate_steps: z.array(z.string()),
  limit_note: z.string().nullable().optional(),
  channel: z.array(z.string()),
  sources: z.array(ActivitySourceSchema).min(1),
  confidence: ConfidenceSchema,
  tags: z.array(z.string()),
  raw_text: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  version: z.number(),
});

export const BankSchema = z.object({
  code: z.string(),
  name: z.string(),
  short_name: z.string(),
  tier: z.enum(['T1', 'T2', 'T3', 'T4', 'NETWORK']),
  group: z.string(),
  region: z.string(),
  color: z.string(),
  active: z.boolean(),
  official_url: z.string().optional(),
  app_name: z.string().optional(),
  app_scheme: z.string().optional(),
  fallback_scheme: z.string().optional(),
  app_store_url: z.string().optional(),
});

export const DailySyncRecordSchema = z.object({
  last_run_at: z.string(),
  newly_added_ids: z.array(z.string()),
  newly_offline_ids: z.array(z.string()),
  total_offline_count: z.number(),
  checked_sources: z.number(),
  reachable_sources: z.number(),
  auto_discovered_count: z.number().optional(),
  pending_review_added_count: z.number().optional(),
  pending_review_count: z.number().optional(),
  expired_skipped_count: z.number().optional(),
});

export const CommunityActivitySchema = z.object({
  id: z.string(),
  issuer_code: z.string(),
  issuer_name: z.string(),
  issuer_tier: z.enum(['T1', 'T2', 'T3', 'T4', 'NETWORK']),
  title: z.string(),
  source_platform: z.enum(['flyert', 'smzdm', '51credit', 'cardholder']),
  source_board: z.string(),
  source_url: z.string(),
  category: z.enum([
    'targeted',
    'stacking',
    'points_mileage',
    'overseas_pay',
    'retention_benefit',
    'alert',
  ]),
  heat_level: z.enum(['hot', 'verified_tip', 'targeted_only']),
  card_products: z.array(z.string()),
  card_brands: z.array(z.string()),
  start_date: z.string(),
  end_date: z.string(),
  is_long_term: z.boolean(),
  status: z.enum(['upcoming', 'active', 'ending_soon', 'ended']),
  summary: z.string(),
  entry_path: z.string(),
  community_feedback: z.string(),
  tags: z.array(z.string()),
  reported_at: z.string(),
  updated_at: z.string(),
});

export const ManifestSchema = z.object({
  version: z.string(),
  generated_at: z.string(),
  last_updated: z.string(),
  mock: z.boolean(),
  total_activities: z.number(),
  active_activities: z.number(),
  new_activities_count: z.number().optional(),
  offline_activities_count: z.number().optional(),
  pending_review_count: z.number().optional(),
  community_activities_count: z.number().optional(),
  community_total_count: z.number().optional(),
  duplicates_merged: z.number(),
  shards: z.array(z.string()),
  coverage: z.object({
    T1: z.object({ covered: z.number(), total: z.number() }),
    T2: z.object({ covered: z.number(), total: z.number() }),
    T3: z.object({ covered: z.number(), total: z.number() }),
  }),
  validation: z.object({
    passed: z.boolean(),
    errors: z.number(),
    verified_ratio: z.number(),
  }),
  daily_sync: DailySyncRecordSchema.optional(),
});
