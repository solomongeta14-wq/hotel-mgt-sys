import { Department, PaymentStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { addUtcDays, endOfUtcDay, formatIsoDate, startOfUtcDay } from './occupancy.service.js';

export interface RevenueBucket {
  amount: number;
  count: number;
  startDate: string;
  endDate: string;
}

export interface RevenueTrendPoint {
  bucket: string;
  label: string;
  amount: number;
  count: number;
}

export interface RevenueByDepartmentItem {
  department: Department;
  label: string;
  amount: number;
  count: number;
  sharePercent: number;
}

export interface RevenueSummaryResponse {
  currency: string;
  summaries: {
    daily: RevenueBucket;
    weekly: RevenueBucket;
    monthly: RevenueBucket;
    annual: RevenueBucket;
    filtered: RevenueBucket;
  };
  trend: RevenueTrendPoint[];
  byDepartment: RevenueByDepartmentItem[];
}

const DEPARTMENT_LABELS: Record<Department, string> = {
  ROOMS: 'Rooms & Accommodation',
  RESTAURANT: 'Restaurant & Dining',
  POS: 'Bar & Point of Sale',
  LAUNDRY: 'Laundry Services',
  SERVICES: 'Hotel Services & Spa',
};

function toNumber(val: unknown): number {
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'toNumber' in val && typeof (val as { toNumber: () => number }).toNumber === 'function') {
    return (val as { toNumber: () => number }).toNumber();
  }
  return Number(val ?? 0);
}

async function aggregatePayments(start: Date, end: Date): Promise<RevenueBucket> {
  const result = await prisma.payment.aggregate({
    where: {
      status: PaymentStatus.PAID,
      paidAt: {
        gte: start,
        lte: end,
      },
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  return {
    amount: Number(toNumber(result._sum.amount).toFixed(2)),
    count: result._count.id,
    startDate: formatIsoDate(start),
    endDate: formatIsoDate(end),
  };
}

export async function getRevenueSummary(
  rangeStart: Date,
  rangeEnd: Date,
  currency = 'ETB',
): Promise<RevenueSummaryResponse> {
  const start = startOfUtcDay(rangeStart);
  const end = endOfUtcDay(rangeEnd);

  const dailyStart = startOfUtcDay(end);
  const weeklyStart = startOfUtcDay(addUtcDays(end, -6));
  const monthlyStart = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1, 0, 0, 0, 0));
  const annualStart = new Date(Date.UTC(end.getUTCFullYear(), 0, 1, 0, 0, 0, 0));

  const [daily, weekly, monthly, annual, filtered, rangePayments] = await Promise.all([
    aggregatePayments(dailyStart, end),
    aggregatePayments(weeklyStart, end),
    aggregatePayments(monthlyStart, end),
    aggregatePayments(annualStart, end),
    aggregatePayments(start, end),
    prisma.payment.findMany({
      where: {
        status: PaymentStatus.PAID,
        paidAt: {
          gte: start,
          lte: end,
        },
      },
      select: {
        amount: true,
        department: true,
        paidAt: true,
      },
      orderBy: { paidAt: 'asc' },
    }),
  ]);

  const dayDiff = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
  );
  const groupByMonth = dayDiff > 60;

  const trendMap = new Map<string, { label: string; amount: number; count: number }>();

  if (!groupByMonth) {
    for (let d = new Date(start); d <= end; d = addUtcDays(d, 1)) {
      const key = formatIsoDate(d);
      trendMap.set(key, {
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
        amount: 0,
        count: 0,
      });
    }
  } else {
    let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    const endMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
    while (cursor <= endMonth) {
      const key = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`;
      trendMap.set(key, {
        label: cursor.toLocaleDateString('en-US', {
          month: 'short',
          year: '2-digit',
          timeZone: 'UTC',
        }),
        amount: 0,
        count: 0,
      });
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
    }
  }

  const deptTotals = new Map<Department, { amount: number; count: number }>();
  for (const dept of Object.values(Department)) {
    deptTotals.set(dept, { amount: 0, count: 0 });
  }

  for (const p of rangePayments) {
    const amt = toNumber(p.amount);
    const key = groupByMonth ? p.paidAt.toISOString().slice(0, 7) : formatIsoDate(p.paidAt);
    const bucket = trendMap.get(key);
    if (bucket) {
      bucket.amount = Number((bucket.amount + amt).toFixed(2));
      bucket.count += 1;
    }

    const deptEntry = deptTotals.get(p.department);
    if (deptEntry) {
      deptEntry.amount = Number((deptEntry.amount + amt).toFixed(2));
      deptEntry.count += 1;
    }
  }

  const totalFilteredAmount = filtered.amount;
  const byDepartment: RevenueByDepartmentItem[] = Object.values(Department).map((dept) => {
    const entry = deptTotals.get(dept) ?? { amount: 0, count: 0 };
    const sharePercent =
      totalFilteredAmount > 0 ? Number(((entry.amount / totalFilteredAmount) * 100).toFixed(1)) : 0;
    return {
      department: dept,
      label: DEPARTMENT_LABELS[dept],
      amount: entry.amount,
      count: entry.count,
      sharePercent,
    };
  });

  return {
    currency,
    summaries: {
      daily,
      weekly,
      monthly,
      annual,
      filtered,
    },
    trend: Array.from(trendMap.entries()).map(([bucket, data]) => ({
      bucket,
      label: data.label,
      amount: data.amount,
      count: data.count,
    })),
    byDepartment,
  };
}
