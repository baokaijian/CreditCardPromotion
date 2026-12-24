import dayjs from 'dayjs';
import { ActivityStatus } from '../types/activity';

export const STATUS_WEIGHT: Record<ActivityStatus, number> = {
  active: 0,
  ending_soon: 1,
  upcoming: 2,
  ended: 3,
};

/**
 * 派生活动状态：
 * - start_date > today -> upcoming
 * - end_date < today -> ended
 * - start_date <= today <= end_date && end_date - today <= 7 -> ending_soon
 * - 其余 -> active
 */
export function deriveStatus(
  startDate: string,
  endDate: string,
  today: Date | string = new Date()
): ActivityStatus {
  const ref = dayjs(today).startOf('day');
  const start = dayjs(startDate).startOf('day');
  const end = dayjs(endDate).startOf('day');

  if (start.isAfter(ref)) {
    return 'upcoming';
  }
  if (end.isBefore(ref)) {
    return 'ended';
  }
  const remainingDays = end.diff(ref, 'day');
  if (remainingDays <= 7) {
    return 'ending_soon';
  }
  return 'active';
}

export function daysUntilEnd(endDate: string, today: Date | string = new Date()): number {
  const ref = dayjs(today).startOf('day');
  const end = dayjs(endDate).startOf('day');
  return end.diff(ref, 'day');
}
