import dayjs from 'dayjs';
import {
  ActivityIndexItem,
  FilterCriteria,
  RegionView,
  SortKey,
  TimePreset,
} from '../types/activity';
import { inScope } from './scope';
import { searchActivities } from './search';
import { STATUS_WEIGHT } from './status';

export function resolveTimeRange(
  preset: TimePreset,
  customFrom: string,
  customTo: string,
  today: Date | string = new Date()
): { from: string | null; to: string | null } {
  const ref = dayjs(today);
  switch (preset) {
    case 'today': {
      const d = ref.format('YYYY-MM-DD');
      return { from: d, to: d };
    }
    case 'week':
      return {
        from: ref.startOf('week').format('YYYY-MM-DD'),
        to: ref.endOf('week').format('YYYY-MM-DD'),
      };
    case 'month':
      return {
        from: ref.startOf('month').format('YYYY-MM-DD'),
        to: ref.endOf('month').format('YYYY-MM-DD'),
      };
    case 'quarter': {
      const qStartMonth = Math.floor(ref.month() / 3) * 3;
      const start = ref.month(qStartMonth).startOf('month');
      const end = start.add(2, 'month').endOf('month');
      return { from: start.format('YYYY-MM-DD'), to: end.format('YYYY-MM-DD') };
    }
    case 'custom':
      return {
        from: customFrom || null,
        to: customTo || null,
      };
    case 'all':
    default:
      return { from: null, to: null };
  }
}

/**
 * 纯函数筛选：依次按地区口径 -> 银行 -> 活动类型 -> 状态 -> 时间交集 -> 权益分 -> 关键词搜索过滤
 */
export function filterActivities(
  list: ActivityIndexItem[],
  filters: FilterCriteria,
  view: RegionView,
  today: Date | string = new Date()
): ActivityIndexItem[] {
  const { from, to } = resolveTimeRange(filters.timePreset, filters.dateFrom, filters.dateTo, today);
  const bankSet = filters.banks.length > 0 ? new Set(filters.banks) : null;
  const typeSet = filters.types.length > 0 ? new Set(filters.types) : null;
  const statusSet = filters.statuses.length > 0 ? new Set(filters.statuses) : null;

  const filtered = list.filter((item) => {
    if (!inScope(item, view)) return false;

    if (bankSet && !bankSet.has(item.issuer_code)) return false;

    if (typeSet && !item.activity_types.some((t) => typeSet.has(t))) return false;

    if (statusSet && !statusSet.has(item.status)) return false;

    if (filters.onlyNew && !item.is_new) return false;

    // 时间区间匹配规则：活动周期 [start_date, end_date] 与筛选区间 [from, to] 有交集
    if (from && item.end_date < from) return false;
    if (to && item.start_date > to) return false;

    // 权益分过滤：当 minScore > 0 时，排除非数值权益 (null) 及低于阈值的活动
    if (filters.minScore > 0) {
      if (item.benefit.benefit_score == null || item.benefit.benefit_score < filters.minScore) {
        return false;
      }
    }

    return true;
  });

  if (filters.search.trim()) {
    return searchActivities(filtered, filters.search);
  }
  return filtered;
}

/**
 * 纯函数排序：默认按状态权重 -> 权益分降序（null 置底）-> 开始日期降序
 */
export function sortActivities(list: ActivityIndexItem[], sortKey: SortKey = 'default'): ActivityIndexItem[] {
  const copy = [...list];
  copy.sort((a, b) => {
    const sa = a.benefit.benefit_score ?? -1;
    const sb = b.benefit.benefit_score ?? -1;

    switch (sortKey) {
      case 'score_desc':
        return sb - sa || STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status];
      case 'score_asc': {
        const ascA = a.benefit.benefit_score ?? Number.MAX_SAFE_INTEGER;
        const ascB = b.benefit.benefit_score ?? Number.MAX_SAFE_INTEGER;
        return ascA - ascB || STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status];
      }
      case 'end_asc':
        return a.end_date.localeCompare(b.end_date) || sb - sa;
      case 'start_desc':
        return b.start_date.localeCompare(a.start_date) || sb - sa;
      case 'updated_desc':
        return b.updated_at.localeCompare(a.updated_at) || sb - sa;
      case 'default':
      default:
        return (
          STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status] ||
          sb - sa ||
          b.start_date.localeCompare(a.start_date)
        );
    }
  });
  return copy;
}
