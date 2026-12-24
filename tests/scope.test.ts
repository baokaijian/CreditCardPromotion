import { describe, expect, it } from 'vitest';
import {
  NB_CODE,
  ZJ_CITIES,
  ZJ_PROVINCE,
  ScopeTarget,
  countExcluded,
  formatAreaLabel,
  inScope,
} from '../src/lib/scope';

const nationalAct: ScopeTarget = {
  area_scope: 'national',
  area_codes: [],
  exclude_area_codes: [],
};

const zjProvinceAct: ScopeTarget = {
  area_scope: 'province',
  area_codes: [ZJ_PROVINCE],
  exclude_area_codes: [],
};

const zjProvinceExclNbAct: ScopeTarget = {
  area_scope: 'province',
  area_codes: [ZJ_PROVINCE],
  exclude_area_codes: [NB_CODE],
};

const hangzhouAct: ScopeTarget = {
  area_scope: 'city',
  area_codes: ['330100'],
  exclude_area_codes: [],
};

const wenzhouAct: ScopeTarget = {
  area_scope: 'city',
  area_codes: ['330300'],
  exclude_area_codes: [],
};

const ningboAct: ScopeTarget = {
  area_scope: 'city',
  area_codes: [NB_CODE],
  exclude_area_codes: [],
};

const ningboBranchAct: ScopeTarget = {
  area_scope: 'branch',
  area_codes: [NB_CODE],
  exclude_area_codes: [],
};

const guangdongAct: ScopeTarget = {
  area_scope: 'province',
  area_codes: ['440000'],
  exclude_area_codes: [],
};

describe('scope.ts 地区口径判定', () => {
  it('ZJ_CITIES 包含 10 个非宁波地市且不含 330200', () => {
    expect(ZJ_CITIES).toHaveLength(10);
    expect(ZJ_CITIES).not.toContain(NB_CODE);
  });

  describe('national 口径（全国视角）', () => {
    it('保留所有地区活动', () => {
      expect(inScope(nationalAct, 'national')).toBe(true);
      expect(inScope(zjProvinceAct, 'national')).toBe(true);
      expect(inScope(zjProvinceExclNbAct, 'national')).toBe(true);
      expect(inScope(hangzhouAct, 'national')).toBe(true);
      expect(inScope(ningboAct, 'national')).toBe(true);
      expect(inScope(guangdongAct, 'national')).toBe(true);
    });
  });

  describe('national_only 口径（仅全国活动）', () => {
    it('只保留 area_scope=national 且 area_codes 为空的活动', () => {
      expect(inScope(nationalAct, 'national_only')).toBe(true);
      expect(inScope(zjProvinceAct, 'national_only')).toBe(false);
      expect(inScope(hangzhouAct, 'national_only')).toBe(false);
      expect(inScope(ningboAct, 'national_only')).toBe(false);
      expect(inScope(guangdongAct, 'national_only')).toBe(false);
      expect(
        inScope({ area_scope: 'online', area_codes: [], exclude_area_codes: [] }, 'national_only')
      ).toBe(false);
    });
  });

  describe('zj_excl_nb 口径（浙江省·不含宁波）', () => {
    it('全国活动默认覆盖浙江，应保留', () => {
      expect(inScope(nationalAct, 'zj_excl_nb')).toBe(true);
    });

    it('浙江省活动、杭州与温州活动应保留', () => {
      expect(inScope(zjProvinceAct, 'zj_excl_nb')).toBe(true);
      expect(inScope(hangzhouAct, 'zj_excl_nb')).toBe(true);
      expect(inScope(wenzhouAct, 'zj_excl_nb')).toBe(true);
    });

    it('area_codes=["330200"] 的宁波城市与宁波分行活动必须排除', () => {
      expect(inScope(ningboAct, 'zj_excl_nb')).toBe(false);
      expect(inScope(ningboBranchAct, 'zj_excl_nb')).toBe(false);
    });

    it('显式 exclude_area_codes 含 330200 的活动在 zj_excl_nb 下排除（显式排除优先）', () => {
      expect(inScope(zjProvinceExclNbAct, 'zj_excl_nb')).toBe(false);
    });

    it('其他省份专属活动在 zj_excl_nb 下排除', () => {
      expect(inScope(guangdongAct, 'zj_excl_nb')).toBe(false);
    });
  });

  describe('zj_all 口径（浙江全省·含宁波）', () => {
    it('保留全国、浙江省、非宁波地市及宁波专属活动', () => {
      expect(inScope(nationalAct, 'zj_all')).toBe(true);
      expect(inScope(zjProvinceAct, 'zj_all')).toBe(true);
      expect(inScope(hangzhouAct, 'zj_all')).toBe(true);
      expect(inScope(ningboAct, 'zj_all')).toBe(true);
      expect(inScope(ningboBranchAct, 'zj_all')).toBe(true);
    });

    it('仍排除其他省份专属与显式排除 330200 的规则', () => {
      expect(inScope(guangdongAct, 'zj_all')).toBe(false);
      expect(inScope(zjProvinceExclNbAct, 'zj_all')).toBe(false);
    });
  });

  describe('countExcluded & formatAreaLabel', () => {
    it('统计 zj_excl_nb 下因宁波规则排除的活动数（默认不含已结束）', () => {
      const list = [
        { ...nationalAct, status: 'active' },
        { ...ningboAct, status: 'active' },
        { ...ningboBranchAct, status: 'ending_soon' },
        { ...zjProvinceExclNbAct, status: 'active' },
        { ...ningboAct, status: 'ended' },
        { ...guangdongAct, status: 'active' },
      ];
      expect(countExcluded(list, 'zj_excl_nb')).toBe(3);
      expect(countExcluded(list, 'zj_excl_nb', true)).toBe(4);
      expect(countExcluded(list, 'national')).toBe(0);
      expect(countExcluded(list, 'zj_all')).toBe(0);
    });

    it('正确格式化地区文案', () => {
      expect(formatAreaLabel(nationalAct)).toBe('全国');
      expect(formatAreaLabel(hangzhouAct)).toBe('杭州市');
      expect(formatAreaLabel(zjProvinceExclNbAct)).toBe('浙江省（不含宁波市）');
    });
  });
});
