import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import rawBanks from '../public/data/banks.json';
import rawIndex from '../public/data/index.json';
import rawManifest from '../public/data/manifest.json';
import rawCmbShard from '../public/data/activities/CMB.json';
import rawHzbankShard from '../public/data/activities/HZBANK.json';
import rawNbcbShard from '../public/data/activities/NBCB.json';
import { filterActivities } from '../src/lib/query';
import {
  ActivityIndexItemSchema,
  ActivitySchema,
  BankSchema,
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

  it('index.json 与代表银行分片通过 Zod 校验、无示例占位文案且支持 onlyNew 筛选', () => {
    const index = z.array(ActivityIndexItemSchema).parse(rawIndex);

    expect(index.some((a) => a.title.includes('示例：'))).toBe(false);
    expect(index.some((a) => a.primary_source_url.includes('example.com'))).toBe(false);
    // 每条真实活动均需标注适配卡种与卡组织
    expect(index.every((a) => a.card_products.length > 0 && a.card_brands.length > 0)).toBe(true);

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
    expect(newOnly.length).toBeGreaterThan(0);
    expect(newOnly.every((a) => a.is_new === true)).toBe(true);

    expect(z.array(ActivitySchema).parse(rawCmbShard).length).toBeGreaterThan(0);
    expect(z.array(ActivitySchema).parse(rawHzbankShard).length).toBeGreaterThan(0);
    expect(z.array(ActivitySchema).parse(rawNbcbShard).length).toBeGreaterThan(0);
  });
});
