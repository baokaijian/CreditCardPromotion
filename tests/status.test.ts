import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { daysUntilEnd, deriveStatus } from '../src/lib/status';

describe('status.ts 活动状态派生', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T10:00:00+08:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('start_date > today 返回 upcoming', () => {
    expect(deriveStatus('2026-06-16', '2026-08-31')).toBe('upcoming');
  });

  it('start_date <= today <= end_date 且剩余 > 7 天返回 active', () => {
    expect(deriveStatus('2026-06-01', '2026-06-23')).toBe('active');
    expect(daysUntilEnd('2026-06-23')).toBe(8);
  });

  it('start_date <= today <= end_date 且剩余 <= 7 天返回 ending_soon（含 0 天与 7 天边界）', () => {
    expect(deriveStatus('2026-06-01', '2026-06-22')).toBe('ending_soon');
    expect(deriveStatus('2026-06-01', '2026-06-15')).toBe('ending_soon');
    expect(daysUntilEnd('2026-06-22')).toBe(7);
  });

  it('end_date < today 返回 ended', () => {
    expect(deriveStatus('2026-05-01', '2026-06-14')).toBe('ended');
  });
});
