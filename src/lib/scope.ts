import { AREA_LABELS, AreaScope, RegionView } from '../types/activity';

export const ZJ_PROVINCE = '330000';
export const NB_CODE = '330200';

/** 浙江省内除宁波外的 10 个设区市行政区划代码 */
export const ZJ_CITIES: readonly string[] = [
  '330100', // 杭州
  '330300', // 温州
  '330400', // 嘉兴
  '330500', // 湖州
  '330600', // 绍兴
  '330700', // 金华
  '330800', // 衢州
  '330900', // 舟山
  '331000', // 台州
  '331100', // 丽水
];

export interface ScopeTarget {
  area_scope: AreaScope;
  area_codes: string[];
  exclude_area_codes: string[];
}

/**
 * 地区口径判定（硬约束，优先级：显式排除 > 显式包含 > 范围兜底）
 */
export function inScope(a: ScopeTarget, view: RegionView): boolean {
  if (view === 'national') return true;
  if (view === 'national_only') {
    return a.area_scope === 'national' && a.area_codes.length === 0;
  }
  if (view === 'zj_excl_nb') {
    if (a.exclude_area_codes.includes(NB_CODE)) return false;
    if (a.area_codes.length === 0) return a.area_scope === 'national';
    if (a.area_codes.includes(ZJ_PROVINCE)) return true;
    return a.area_codes.some((c) => ZJ_CITIES.includes(c));
  }
  // zj_all
  if (a.exclude_area_codes.includes(NB_CODE)) return false;
  if (a.area_codes.length === 0) return a.area_scope === 'national';
  if (a.area_codes.includes(ZJ_PROVINCE) || a.area_codes.includes(NB_CODE)) return true;
  return a.area_codes.some((c) => ZJ_CITIES.includes(c));
}

/**
 * 判断某活动在 zj_excl_nb 口径下是否因宁波规则被排除
 */
export function isExcludedByNingboRule(a: ScopeTarget, view: RegionView): boolean {
  if (view !== 'zj_excl_nb') return false;
  if (inScope(a, 'zj_excl_nb')) return false;
  return a.area_codes.includes(NB_CODE) || a.exclude_area_codes.includes(NB_CODE);
}

/**
 * 统计在当前口径下被排除的宁波相关活动数（用于顶部提示条）
 */
export function countExcluded<T extends ScopeTarget & { status?: string }>(
  list: T[],
  view: RegionView,
  includeEnded = false
): number {
  if (view !== 'zj_excl_nb') return 0;
  return list.filter((a) => {
    if (!includeEnded && a.status === 'ended') return false;
    return isExcludedByNingboRule(a, view);
  }).length;
}

/**
 * 格式化地区展示文案
 */
export function formatAreaLabel(a: ScopeTarget): string {
  if (a.area_codes.length === 0) {
    return a.area_scope === 'national' ? '全国' : a.area_scope === 'online' ? '线上' : '不限地区';
  }
  const names = a.area_codes.map((c) => AREA_LABELS[c] ?? c);
  const base = names.length <= 2 ? names.join(' / ') : `${names.slice(0, 2).join(' / ')} 等${names.length}地`;
  if (a.exclude_area_codes.length > 0) {
    const exclNames = a.exclude_area_codes.map((c) => AREA_LABELS[c] ?? c).join('、');
    return `${base}（不含${exclNames}）`;
  }
  return base;
}
