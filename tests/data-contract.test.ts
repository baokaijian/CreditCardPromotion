import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import rawBanks from '../public/data/banks.json';
import rawCommunity from '../public/data/community.json';
import rawIndex from '../public/data/index.json';
import rawManifest from '../public/data/manifest.json';
import rawCmbShard from '../public/data/activities/CMB.json';
import rawHzbankShard from '../public/data/activities/HZBANK.json';
import rawNbcbShard from '../public/data/activities/NBCB.json';
import { filterCommunityActivities } from '../src/lib/communityQuery';
import { filterActivities } from '../src/lib/query';
import {
  ActivityIndexItemSchema,
  ActivitySchema,
  BankSchema,
  CommunityActivitySchema,
  ManifestSchema,
} from '../src/types/activity';

describe('public/data 真实数据契约与每日同步校验', () => {
  it('manifest.json 符合 Zod 契约且 mock 为 false', () => {
    const manifest = ManifestSchema.parse(rawManifest);
    expect(manifest.mock).toBe(false);
    expect(manifest.total_activities).toBeGreaterThanOrEqual(40);
    expect(manifest.coverage.T1.covered).toBe(18);
    expect(manifest.coverage.T2.covered).toBe(12);
    expect(manifest.daily_sync).toBeDefined();
  });

  it('banks.json 包含官方链接且全部通过 BankSchema', () => {
    const banks = z.array(BankSchema).parse(rawBanks);
    expect(banks.length).toBeGreaterThanOrEqual(38);
    expect(banks.every((b) => Boolean(b.official_url && b.official_url.startsWith('http')))).toBe(
      true
    );
  });

  it('index.json 与代表银行分片通过 Zod 校验、无示例占位文案且无过期活动误标进行中或新增', () => {
    const manifest = ManifestSchema.parse(rawManifest);
    const index = z.array(ActivityIndexItemSchema).parse(rawIndex);
    const buildDate = manifest.generated_at.slice(0, 10);

    expect(index.some((a) => a.title.includes('示例：'))).toBe(false);
    expect(index.some((a) => a.primary_source_url.includes('example.com'))).toBe(false);
    // 每条真实活动均需标注适配卡种与卡组织
    expect(index.every((a) => a.card_products.length > 0 && a.card_brands.length > 0)).toBe(true);

    // 数据质量红线：已过期活动严禁标为进行中或新增
    const badExpired = index.filter(
      (a) => !a.is_long_term && a.end_date < buildDate && (a.status !== 'ended' || a.is_new)
    );
    expect(badExpired).toEqual([]);

    // 回归验证：4 条已核实截止的兴业银行历史活动必须为 ended 且 is_new=false
    const verifiedExpiredCibUrls = [
      'https://creditcard.cib.com.cn/promotion/national/20250916.html',
      'https://creditcard.cib.com.cn/promotion/national/20250916_1.html',
      'https://creditcard.cib.com.cn/promotion/national/20251231.html',
      'https://creditcard.cib.com.cn/promotion/national/20260930.html',
    ];
    for (const url of verifiedExpiredCibUrls) {
      const found = index.find((a) => a.primary_source_url === url);
      expect(found).toBeDefined();
      expect(found?.status).toBe('ended');
      expect(found?.is_new).toBe(false);
    }

    // 真实跨年活动保留为有效进行中
    const crossYearCib = index.find(
      (a) => a.primary_source_url === 'https://creditcard.cib.com.cn/promotion/national/20260413.html'
    );
    expect(crossYearCib).toBeDefined();
    expect(crossYearCib?.start_date).toBe('2026-04-01');
    expect(crossYearCib?.end_date).toBe('2027-03-31');
    expect(crossYearCib?.status).toBe('active');

    // onlyNew 筛选在有新增或零新增场景下均仅返回有效新活动
    const newOnly = filterActivities(
      index,
      {
        banks: [],
        types: [],
        statuses: ['active', 'ending_soon', 'upcoming'],
        timePreset: 'all',
        dateFrom: '',
        dateTo: '',
        minScore: 0,
        search: '',
        onlyNew: true,
      },
      'national'
    );
    expect(newOnly.every((a) => a.is_new === true && a.status !== 'ended')).toBe(true);

    expect(z.array(ActivitySchema).parse(rawCmbShard).length).toBeGreaterThan(0);
    expect(z.array(ActivitySchema).parse(rawHzbankShard).length).toBeGreaterThan(0);
    expect(z.array(ActivitySchema).parse(rawNbcbShard).length).toBeGreaterThan(0);
  });

  it('community.json 通过 CommunityActivitySchema 校验，并与官方活动完全隔离', () => {
    const manifest = ManifestSchema.parse(rawManifest);
    const officialIndex = z.array(ActivityIndexItemSchema).parse(rawIndex);
    const community = z.array(CommunityActivitySchema).parse(rawCommunity);
    const officialIds = new Set(officialIndex.map((a) => a.id));
    const buildDate = manifest.generated_at.slice(0, 10);

    expect(community.length).toBeGreaterThanOrEqual(10);
    // 包含飞客茶馆、什么值得买等主流社区来源
    expect(community.some((c) => c.source_platform === 'flyert')).toBe(true);
    expect(community.some((c) => c.source_platform === 'smzdm')).toBe(true);
    // 与官方活动 ID 完全隔离，互不混用
    expect(community.every((c) => !officialIds.has(c.id))).toBe(true);
    // 不允许过期社区条目仍标为进行中
    const badExpired = community.filter(
      (c) => !c.is_long_term && c.end_date < buildDate && c.status !== 'ended'
    );
    expect(badExpired).toEqual([]);

    // 统一检索验证：按银行与关键词可准确查找对应社区参考
    const bankMap = new Map(z.array(BankSchema).parse(rawBanks).map((b) => [b.code, b]));
    const cmbComm = filterCommunityActivities(
      community,
      {
        search: '招行',
        banks: [],
        platform: 'all',
        category: 'all',
        onlyMyBanks: false,
        myBankCodes: new Set(),
        showEnded: false,
      },
      bankMap
    );
    expect(cmbComm.length).toBeGreaterThan(0);
    expect(cmbComm.every((c) => c.issuer_code === 'CMB')).toBe(true);
  });
});
