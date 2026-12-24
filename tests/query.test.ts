import { describe, expect, it } from 'vitest';
import { CSV_HEADERS, toCSV } from '../src/lib/export';
import { filterActivities, sortActivities } from '../src/lib/query';
import { ActivityIndexItem, FilterCriteria } from '../src/types/activity';

function makeItem(overrides: Partial<ActivityIndexItem>): ActivityIndexItem {
  return {
    id: 'TEST-001',
    issuer_code: 'CMB',
    issuer_name: '招商银行',
    issuer_tier: 'T1',
    title: '示例：周三餐饮5折',
    summary: '指定餐饮商户5折最高减50元',
    activity_types: ['threshold_reduction', 'dining'],
    card_products: ['白金卡'],
    card_brands: ['银联'],
    target_audience: ['存量'],
    area_scope: 'national',
    area_codes: [],
    exclude_area_codes: [],
    start_date: '2026-06-01',
    end_date: '2026-06-30',
    is_long_term: false,
    status: 'active',
    benefit: { type: 'discount', discount_rate: 0.5, cap_amount: 50, benefit_score: 78 },
    channel: ['app'],
    confidence: { level: 'A', verified: true, verified_at: '2026-06-01' },
    sources_count: 1,
    primary_source_url: 'https://example.com/1',
    tags: ['周三', '餐饮'],
    created_at: '2026-06-01T10:00:00+08:00',
    updated_at: '2026-06-10T10:00:00+08:00',
    version: 1,
    ...overrides,
  };
}

const DEFAULT_FILTERS: FilterCriteria = {
  banks: [],
  types: [],
  statuses: ['active', 'ending_soon', 'upcoming'],
  timePreset: 'all',
  dateFrom: '',
  dateTo: '',
  minScore: 0,
  search: '',
};

describe('query.ts 筛选与排序', () => {
  const dataset: ActivityIndexItem[] = [
    makeItem({ id: 'A1', issuer_code: 'CMB', issuer_name: '招商银行', status: 'active', benefit: { type: 'discount', benefit_score: 78 } }),
    makeItem({
      id: 'A2',
      issuer_code: 'HZBANK',
      issuer_name: '杭州银行',
      issuer_tier: 'T2',
      title: '示例：杭州消费返现',
      activity_types: ['cashback', 'dining'],
      area_scope: 'city',
      area_codes: ['330100'],
      status: 'ending_soon',
      benefit: { type: 'cashback', cashback_rate: 6, benefit_score: 82 },
    }),
    makeItem({
      id: 'A3',
      issuer_code: 'NBCB',
      issuer_name: '宁波银行',
      issuer_tier: 'T3',
      title: '示例：宁波新户礼',
      activity_types: ['new_card'],
      area_scope: 'city',
      area_codes: ['330200'],
      status: 'active',
      benefit: { type: 'gift', gift_value_est: 150, benefit_score: 70 },
    }),
    makeItem({
      id: 'A4',
      issuer_code: 'ICBC',
      issuer_name: '中国工商银行',
      title: '示例：贵宾厅权益',
      activity_types: ['lounge'],
      status: 'upcoming',
      start_date: '2026-07-01',
      end_date: '2026-09-30',
      benefit: { type: 'service', benefit_score: null },
    }),
    makeItem({
      id: 'A5',
      issuer_code: 'CMB',
      issuer_name: '招商银行',
      title: '示例：历史已结束活动',
      status: 'ended',
      start_date: '2026-01-01',
      end_date: '2026-02-01',
      benefit: { type: 'cashback', benefit_score: 90 },
    }),
  ];

  it('4 维组合筛选（银行 × 类型 × 状态 × 时间交集）精确匹配', () => {
    const res = filterActivities(
      dataset,
      {
        ...DEFAULT_FILTERS,
        banks: ['HZBANK', 'CMB'],
        types: ['cashback'],
        statuses: ['ending_soon'],
        timePreset: 'custom',
        dateFrom: '2026-06-15',
        dateTo: '2026-06-20',
      },
      'zj_excl_nb'
    );
    expect(res.map((i) => i.id)).toEqual(['A2']);
  });

  it('zj_excl_nb 口径下排除宁波活动，zj_all 口径下包含宁波活动', () => {
    const excl = filterActivities(dataset, DEFAULT_FILTERS, 'zj_excl_nb');
    expect(excl.some((i) => i.id === 'A3')).toBe(false);

    const all = filterActivities(dataset, DEFAULT_FILTERS, 'zj_all');
    expect(all.some((i) => i.id === 'A3')).toBe(true);
  });

  it('支持拼音首字母模糊搜索（hzyh -> 杭州银行）', () => {
    const res = filterActivities(dataset, { ...DEFAULT_FILTERS, search: 'hzyh' }, 'national');
    expect(res.map((i) => i.id)).toEqual(['A2']);
  });

  it('minScore > 0 时过滤掉非数值权益 (null) 与低分活动', () => {
    const res = filterActivities(dataset, { ...DEFAULT_FILTERS, minScore: 80 }, 'national');
    expect(res.map((i) => i.id)).toEqual(['A2']);
  });

  it('默认排序：状态权重 -> 权益分降序（null 置底）', () => {
    const sorted = sortActivities(dataset, 'default');
    expect(sorted.map((i) => i.id)).toEqual(['A1', 'A3', 'A2', 'A4', 'A5']);
  });

  it('toCSV 输出 UTF-8 BOM、>= 12 列且行数与筛选结果一致', () => {
    expect(CSV_HEADERS.length).toBeGreaterThanOrEqual(12);
    const csv = toCSV(dataset.slice(0, 2));
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines).toHaveLength(3); // 1 header + 2 rows
  });

  it('性能约束：3000 条活动筛选与排序耗时 < 100ms', () => {
    const large: ActivityIndexItem[] = Array.from({ length: 3000 }, (_, i) =>
      makeItem({
        id: `PERF-${i}`,
        issuer_code: i % 3 === 0 ? 'CMB' : i % 3 === 1 ? 'HZBANK' : 'NBCB',
        area_scope: i % 3 === 0 ? 'national' : 'city',
        area_codes: i % 3 === 0 ? [] : i % 3 === 1 ? ['330100'] : ['330200'],
        benefit: { type: 'cashback', cashback_rate: 5, benefit_score: (i % 60) + 30 },
      })
    );
    const start = performance.now();
    const res = sortActivities(
      filterActivities(large, { ...DEFAULT_FILTERS, minScore: 50 }, 'zj_excl_nb'),
      'default'
    );
    const elapsed = performance.now() - start;
    expect(res.length).toBeGreaterThan(0);
    expect(res.every((a) => !a.area_codes.includes('330200'))).toBe(true);
    expect(elapsed).toBeLessThan(100);
  });
});
