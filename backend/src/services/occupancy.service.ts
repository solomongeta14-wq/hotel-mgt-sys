import { ReservationStatus, RoomStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';

export interface OccupancyTrendPoint {
  date: string;
  label: string;
  occupiedRooms: number;
  totalActiveRooms: number;
  occupancyRate: number;
}

export interface OccupancySummary {
  occupancyRate: number;
  liveOccupancyRate: number;
  occupiedRoomNights: number;
  totalActiveRoomNights: number;
  dayCount: number;
  totalActiveRooms: number;
  currentlyOccupiedRooms: number;
  formula: string;
  periodStart: string;
  periodEnd: string;
  trend: OccupancyTrendPoint[];
}

export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

export function endOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
  );
}

export function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function computeOccupancyRatePercent(
  occupiedRoomNights: number,
  totalActiveRoomNights: number,
): number {
  if (totalActiveRoomNights <= 0) {
    return 0;
  }
  return Number(((occupiedRoomNights / totalActiveRoomNights) * 100).toFixed(1));
}

export async function getOccupancySummary(
  rangeStart: Date,
  rangeEnd: Date,
): Promise<OccupancySummary> {
  const start = startOfUtcDay(rangeStart);
  const end = endOfUtcDay(rangeEnd);

  const [activeRooms, reservations] = await Promise.all([
    prisma.room.findMany({
      where: { isActive: true },
      select: { id: true, status: true },
    }),
    prisma.reservation.findMany({
      where: {
        status: {
          in: [ReservationStatus.CHECKED_IN, ReservationStatus.COMPLETED],
        },
        checkInDate: { lte: end },
        checkOutDate: { gt: start },
      },
      select: {
        id: true,
        roomId: true,
        checkInDate: true,
        checkOutDate: true,
        status: true,
      },
    }),
  ]);

  const totalActiveRooms = activeRooms.length;
  const currentlyOccupiedRooms = activeRooms.filter((r) => r.status === RoomStatus.OCCUPIED).length;

  const days: Date[] = [];
  for (let cursor = new Date(start); cursor <= end; cursor = addUtcDays(cursor, 1)) {
    days.push(new Date(cursor));
  }

  // Cap daily granularity trend points to <= 90 by sampling/keeping all for <= 90 days,
  // or grouping by month if range spans > 90 days while keeping exact room-night totals.
  let occupiedRoomNights = 0;
  const dailyPoints: OccupancyTrendPoint[] = [];

  const todayIso = formatIsoDate(new Date());

  for (const dayStart of days) {
    const dayEnd = endOfUtcDay(dayStart);
    const dayIso = formatIsoDate(dayStart);

    let dayOccupied = 0;
    if (dayIso === todayIso && currentlyOccupiedRooms > 0) {
      // Ensure live room status and stay records align for today
      const stayedToday = reservations.filter(
        (res) => res.checkInDate <= dayEnd && res.checkOutDate > dayStart,
      ).length;
      dayOccupied = Math.max(stayedToday, currentlyOccupiedRooms);
    } else {
      dayOccupied = reservations.filter(
        (res) => res.checkInDate <= dayEnd && res.checkOutDate > dayStart,
      ).length;
    }

    dayOccupied = Math.min(dayOccupied, totalActiveRooms);
    occupiedRoomNights += dayOccupied;

    dailyPoints.push({
      date: dayIso,
      label: dayStart.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }),
      occupiedRooms: dayOccupied,
      totalActiveRooms,
      occupancyRate: computeOccupancyRatePercent(dayOccupied, totalActiveRooms),
    });
  }

  const dayCount = Math.max(days.length, 1);
  const totalActiveRoomNights = totalActiveRooms * dayCount;
  const occupancyRate = computeOccupancyRatePercent(occupiedRoomNights, totalActiveRoomNights);
  const liveOccupancyRate = computeOccupancyRatePercent(currentlyOccupiedRooms, totalActiveRooms);

  let trend = dailyPoints;
  if (dailyPoints.length > 60) {
    const monthlyMap = new Map<
      string,
      { label: string; occupiedSum: number; totalSum: number; count: number }
    >();
    for (const pt of dailyPoints) {
      const monthKey = pt.date.slice(0, 7);
      const [year, month] = monthKey.split('-').map(Number);
      const label = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      });
      const existing = monthlyMap.get(monthKey) ?? {
        label,
        occupiedSum: 0,
        totalSum: 0,
        count: 0,
      };
      existing.occupiedSum += pt.occupiedRooms;
      existing.totalSum += pt.totalActiveRooms;
      existing.count += 1;
      monthlyMap.set(monthKey, existing);
    }
    trend = Array.from(monthlyMap.entries()).map(([monthKey, val]) => ({
      date: monthKey,
      label: val.label,
      occupiedRooms: Math.round(val.occupiedSum / val.count),
      totalActiveRooms,
      occupancyRate: computeOccupancyRatePercent(val.occupiedSum, val.totalSum),
    }));
  }

  return {
    occupancyRate,
    liveOccupancyRate,
    occupiedRoomNights,
    totalActiveRoomNights,
    dayCount,
    totalActiveRooms,
    currentlyOccupiedRooms,
    formula: 'Occupancy Rate (%) = (Occupied Room-Nights / Total Active Room-Nights) × 100',
    periodStart: formatIsoDate(start),
    periodEnd: formatIsoDate(end),
    trend,
  };
}
