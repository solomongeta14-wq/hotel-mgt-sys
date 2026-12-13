import { describe, expect, it } from 'vitest';
import {
  addUtcDays,
  computeOccupancyRatePercent,
  endOfUtcDay,
  formatIsoDate,
  startOfUtcDay,
} from '../../src/services/occupancy.service.js';
import { resolveDateRange } from '../../src/services/dashboard.service.js';

describe('Occupancy & Date Range Calculations', () => {
  it('computes occupancy rate percentage accurately', () => {
    expect(computeOccupancyRatePercent(0, 0)).toBe(0);
    expect(computeOccupancyRatePercent(10, 20)).toBe(50);
    expect(computeOccupancyRatePercent(7, 20)).toBe(35);
    expect(computeOccupancyRatePercent(13, 30)).toBe(43.3);
  });

  it('normalizes UTC start and end of day boundaries', () => {
    const sample = new Date('2026-12-13T15:42:10.000Z');
    const start = startOfUtcDay(sample);
    const end = endOfUtcDay(sample);

    expect(start.toISOString()).toBe('2026-12-13T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-13T23:59:59.999Z');
    expect(formatIsoDate(addUtcDays(start, -6))).toBe('2026-12-07');
  });

  it('resolves preset and custom reporting date ranges', () => {
    const todayRange = resolveDateRange({ period: 'today', referenceDate: '2026-12-13' });
    expect(formatIsoDate(todayRange.startDate)).toBe('2026-12-13');
    expect(formatIsoDate(todayRange.endDate)).toBe('2026-12-13');

    const weekRange = resolveDateRange({ period: '7d', referenceDate: '2026-12-13' });
    expect(formatIsoDate(weekRange.startDate)).toBe('2026-12-07');
    expect(formatIsoDate(weekRange.endDate)).toBe('2026-12-13');

    const customSwapped = resolveDateRange({
      period: 'custom',
      startDate: '2026-12-10',
      endDate: '2026-12-01',
    });
    expect(formatIsoDate(customSwapped.startDate)).toBe('2026-12-01');
    expect(formatIsoDate(customSwapped.endDate)).toBe('2026-12-10');
  });
});
