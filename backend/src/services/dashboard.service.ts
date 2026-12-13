import {
  AlertCategory,
  AlertSeverity,
  AlertStatus,
  ReservationStatus,
  RoomStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { PERMISSIONS } from '../constants/permissions.js';
import { NotFoundError } from '../utils/errors.js';
import {
  addUtcDays,
  endOfUtcDay,
  formatIsoDate,
  getOccupancySummary,
  startOfUtcDay,
  type OccupancySummary,
} from './occupancy.service.js';
import { getRevenueSummary, type RevenueSummaryResponse } from './revenue.service.js';

export type PeriodPreset = 'today' | '7d' | '30d' | '90d' | '365d' | 'custom';

export interface DashboardDateRange {
  period: PeriodPreset;
  startDate: Date;
  endDate: Date;
  referenceDate: Date;
}

export interface RoomStatusSummary {
  totalRooms: number;
  availableRooms: number;
  occupiedRooms: number;
  reservedRooms: number;
  dirtyRooms: number;
  cleaningRooms: number;
  maintenanceRooms: number;
  outOfServiceRooms: number;
}

export interface OperationsSummary {
  date: string;
  arrivalsToday: number;
  departuresToday: number;
  checkInsToday: number;
  checkOutsToday: number;
  pendingReservations: number;
}

export interface DataSourceInfo {
  mode: 'empty' | 'seeded' | 'mixed' | 'live';
  hasSeededData: boolean;
  seededCount: number;
  liveCount: number;
  label: string;
}

export function resolveDateRange(params: {
  period?: PeriodPreset;
  startDate?: string;
  endDate?: string;
  referenceDate?: string;
}): DashboardDateRange {
  const period = params.period ?? '30d';
  const ref = params.referenceDate ? new Date(`${params.referenceDate}T00:00:00.000Z`) : new Date();
  const refEnd = endOfUtcDay(ref);

  if (period === 'custom' && params.startDate && params.endDate) {
    const customStart = startOfUtcDay(new Date(`${params.startDate}T00:00:00.000Z`));
    const customEnd = endOfUtcDay(new Date(`${params.endDate}T00:00:00.000Z`));
    return {
      period,
      startDate: customStart <= customEnd ? customStart : customEnd,
      endDate: customEnd >= customStart ? customEnd : customStart,
      referenceDate: startOfUtcDay(ref),
    };
  }

  const daysBackMap: Record<Exclude<PeriodPreset, 'custom'>, number> = {
    today: 0,
    '7d': 6,
    '30d': 29,
    '90d': 89,
    '365d': 364,
  };

  const daysBack = daysBackMap[period === 'custom' ? '30d' : period];
  return {
    period,
    startDate: startOfUtcDay(addUtcDays(refEnd, -daysBack)),
    endDate: refEnd,
    referenceDate: startOfUtcDay(ref),
  };
}

export async function getDataSourceInfo(): Promise<DataSourceInfo> {
  const [seededRooms, liveRooms, seededRes, liveRes, seededPay, livePay] = await Promise.all([
    prisma.room.count({ where: { isSeeded: true } }),
    prisma.room.count({ where: { isSeeded: false } }),
    prisma.reservation.count({ where: { isSeeded: true } }),
    prisma.reservation.count({ where: { isSeeded: false } }),
    prisma.payment.count({ where: { isSeeded: true } }),
    prisma.payment.count({ where: { isSeeded: false } }),
  ]);

  const seededCount = seededRooms + seededRes + seededPay;
  const liveCount = liveRooms + liveRes + livePay;

  if (seededCount === 0 && liveCount === 0) {
    return {
      mode: 'empty',
      hasSeededData: false,
      seededCount: 0,
      liveCount: 0,
      label: 'No Operational Records Yet',
    };
  }
  if (seededCount > 0 && liveCount === 0) {
    return {
      mode: 'seeded',
      hasSeededData: true,
      seededCount,
      liveCount,
      label: 'Demo / Seeded Data (PostgreSQL)',
    };
  }
  if (seededCount > 0 && liveCount > 0) {
    return {
      mode: 'mixed',
      hasSeededData: true,
      seededCount,
      liveCount,
      label: 'Live + Seeded Data (PostgreSQL)',
    };
  }
  return {
    mode: 'live',
    hasSeededData: false,
    seededCount,
    liveCount,
    label: 'Live Production Data',
  };
}

export async function getRoomStatusSummary(): Promise<RoomStatusSummary> {
  const grouped = await prisma.room.groupBy({
    by: ['status'],
    where: { isActive: true },
    _count: { id: true },
  });

  const counts = new Map<RoomStatus, number>();
  let totalRooms = 0;
  for (const row of grouped) {
    counts.set(row.status, row._count.id);
    totalRooms += row._count.id;
  }

  return {
    totalRooms,
    availableRooms: counts.get(RoomStatus.AVAILABLE) ?? 0,
    occupiedRooms: counts.get(RoomStatus.OCCUPIED) ?? 0,
    reservedRooms: counts.get(RoomStatus.RESERVED) ?? 0,
    dirtyRooms: counts.get(RoomStatus.DIRTY) ?? 0,
    cleaningRooms: counts.get(RoomStatus.CLEANING) ?? 0,
    maintenanceRooms:
      (counts.get(RoomStatus.MAINTENANCE) ?? 0) + (counts.get(RoomStatus.OUT_OF_SERVICE) ?? 0),
    outOfServiceRooms: counts.get(RoomStatus.OUT_OF_SERVICE) ?? 0,
  };
}

export async function getOperationsSummary(referenceDate: Date): Promise<OperationsSummary> {
  const dayStart = startOfUtcDay(referenceDate);
  const dayEnd = endOfUtcDay(referenceDate);

  const [arrivalsToday, departuresToday, checkInsToday, checkOutsToday, pendingReservations] =
    await Promise.all([
      prisma.reservation.count({
        where: {
          checkInDate: { gte: dayStart, lte: dayEnd },
          status: {
            in: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN],
          },
        },
      }),
      prisma.reservation.count({
        where: {
          checkOutDate: { gte: dayStart, lte: dayEnd },
          status: {
            in: [ReservationStatus.CHECKED_IN, ReservationStatus.COMPLETED],
          },
        },
      }),
      prisma.reservation.count({
        where: {
          actualCheckInAt: { gte: dayStart, lte: dayEnd },
        },
      }),
      prisma.reservation.count({
        where: {
          actualCheckOutAt: { gte: dayStart, lte: dayEnd },
        },
      }),
      prisma.reservation.count({
        where: {
          status: ReservationStatus.PENDING,
        },
      }),
    ]);

  return {
    date: formatIsoDate(dayStart),
    arrivalsToday,
    departuresToday,
    checkInsToday,
    checkOutsToday,
    pendingReservations,
  };
}

export async function getDashboardOverview(
  permissions: string[],
  range: DashboardDateRange,
) {
  const canRooms = permissions.includes(PERMISSIONS.DASHBOARD_ROOMS_VIEW);
  const canReservations = permissions.includes(PERMISSIONS.DASHBOARD_RESERVATIONS_VIEW);
  const canRevenue = permissions.includes(PERMISSIONS.DASHBOARD_REVENUE_VIEW);
  const canPayments = permissions.includes(PERMISSIONS.DASHBOARD_PAYMENTS_VIEW);
  const canActivities = permissions.includes(PERMISSIONS.DASHBOARD_ACTIVITIES_VIEW);
  const canAlerts = permissions.includes(PERMISSIONS.DASHBOARD_ALERTS_VIEW);
  const canOccupancy = canRooms || canReservations || canRevenue;

  const settings = await prisma.systemSetting.findFirst();
  const currency = settings?.defaultCurrency ?? 'ETB';
  const hotelName = settings?.hotelName ?? 'Grand Horizon Hotel';

  const [
    dataSource,
    roomsSummary,
    operationsSummary,
    occupancy,
    revenue,
    recentBookings,
    recentPayments,
    guestActivities,
    operationalAlerts,
  ] = await Promise.all([
    getDataSourceInfo(),
    canRooms ? getRoomStatusSummary() : Promise.resolve(null),
    canReservations ? getOperationsSummary(range.referenceDate) : Promise.resolve(null),
    canOccupancy
      ? getOccupancySummary(range.startDate, range.endDate)
      : Promise.resolve<OccupancySummary | null>(null),
    canRevenue
      ? getRevenueSummary(range.startDate, range.endDate, currency)
      : Promise.resolve<RevenueSummaryResponse | null>(null),
    canReservations
      ? prisma.reservation.findMany({
          take: 6,
          orderBy: { createdAt: 'desc' },
          include: {
            guest: { select: { id: true, fullName: true, vipStatus: true, phone: true } },
            roomCategory: { select: { id: true, name: true, code: true } },
            room: { select: { id: true, roomNumber: true, floor: true } },
          },
        })
      : Promise.resolve(null),
    canPayments
      ? prisma.payment.findMany({
          take: 6,
          orderBy: { paidAt: 'desc' },
          include: {
            guest: { select: { id: true, fullName: true } },
            reservation: { select: { id: true, bookingReference: true } },
          },
        })
      : Promise.resolve(null),
    canActivities
      ? prisma.guestActivity.findMany({
          take: 8,
          orderBy: { occurredAt: 'desc' },
          include: {
            guest: { select: { id: true, fullName: true, vipStatus: true } },
            room: { select: { id: true, roomNumber: true } },
          },
        })
      : Promise.resolve(null),
    canAlerts
      ? prisma.operationalAlert.findMany({
          take: 8,
          where: { status: { in: [AlertStatus.OPEN, AlertStatus.ACKNOWLEDGED] } },
          orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
          include: {
            room: { select: { id: true, roomNumber: true } },
            reservation: { select: { id: true, bookingReference: true } },
          },
        })
      : Promise.resolve(null),
  ]);

  return {
    hotelName,
    currency,
    period: {
      preset: range.period,
      startDate: formatIsoDate(range.startDate),
      endDate: formatIsoDate(range.endDate),
      referenceDate: formatIsoDate(range.referenceDate),
    },
    dataSource,
    roomsSummary,
    operationsSummary,
    occupancy,
    revenue,
    recentBookings: recentBookings?.map((b) => ({
      ...b,
      totalAmount: Number(b.totalAmount),
    })) ?? null,
    recentPayments: recentPayments?.map((p) => ({
      ...p,
      amount: Number(p.amount),
    })) ?? null,
    guestActivities,
    operationalAlerts,
  };
}

export async function getRoomsDrilldown(filters: {
  status?: RoomStatus;
  floor?: number;
  search?: string;
}) {
  return prisma.room.findMany({
    where: {
      isActive: true,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.floor !== undefined ? { floor: filters.floor } : {}),
      ...(filters.search
        ? {
            OR: [
              { roomNumber: { contains: filters.search, mode: 'insensitive' } },
              { wing: { contains: filters.search, mode: 'insensitive' } },
              { category: { name: { contains: filters.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    include: {
      category: { select: { id: true, name: true, code: true, baseRate: true } },
    },
    orderBy: [{ floor: 'asc' }, { roomNumber: 'asc' }],
  });
}

export async function getOperationsDrilldown(filters: {
  filter?: 'all' | 'arrivals' | 'departures' | 'check_ins' | 'check_outs' | 'pending';
  referenceDate: Date;
  search?: string;
}) {
  const dayStart = startOfUtcDay(filters.referenceDate);
  const dayEnd = endOfUtcDay(filters.referenceDate);

  const filterClause = (() => {
    switch (filters.filter) {
      case 'arrivals':
        return {
          checkInDate: { gte: dayStart, lte: dayEnd },
          status: {
            in: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN],
          },
        };
      case 'departures':
        return {
          checkOutDate: { gte: dayStart, lte: dayEnd },
          status: { in: [ReservationStatus.CHECKED_IN, ReservationStatus.COMPLETED] },
        };
      case 'check_ins':
        return { actualCheckInAt: { gte: dayStart, lte: dayEnd } };
      case 'check_outs':
        return { actualCheckOutAt: { gte: dayStart, lte: dayEnd } };
      case 'pending':
        return { status: ReservationStatus.PENDING };
      default:
        return {};
    }
  })();

  const rows = await prisma.reservation.findMany({
    where: {
      ...filterClause,
      ...(filters.search
        ? {
            OR: [
              { bookingReference: { contains: filters.search, mode: 'insensitive' } },
              { guest: { fullName: { contains: filters.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    include: {
      guest: { select: { id: true, fullName: true, phone: true, email: true, vipStatus: true } },
      roomCategory: { select: { id: true, name: true, code: true } },
      room: { select: { id: true, roomNumber: true, floor: true } },
    },
    orderBy: { checkInDate: 'desc' },
    take: 50,
  });

  return rows.map((r) => ({ ...r, totalAmount: Number(r.totalAmount) }));
}

export async function getPaymentsDrilldown(filters: {
  startDate?: Date;
  endDate?: Date;
  department?: string;
}) {
  const rows = await prisma.payment.findMany({
    where: {
      ...(filters.startDate && filters.endDate
        ? { paidAt: { gte: startOfUtcDay(filters.startDate), lte: endOfUtcDay(filters.endDate) } }
        : {}),
      ...(filters.department ? { department: filters.department as never } : {}),
    },
    include: {
      guest: { select: { id: true, fullName: true } },
      reservation: { select: { id: true, bookingReference: true } },
    },
    orderBy: { paidAt: 'desc' },
    take: 50,
  });

  return rows.map((p) => ({ ...p, amount: Number(p.amount) }));
}

export async function getActivitiesDrilldown() {
  return prisma.guestActivity.findMany({
    include: {
      guest: { select: { id: true, fullName: true, vipStatus: true } },
      room: { select: { id: true, roomNumber: true } },
      reservation: { select: { id: true, bookingReference: true } },
    },
    orderBy: { occurredAt: 'desc' },
    take: 50,
  });
}

export async function getAlertsDrilldown(filters: {
  status?: AlertStatus;
  severity?: AlertSeverity;
  category?: AlertCategory;
}) {
  return prisma.operationalAlert.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.severity ? { severity: filters.severity } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    },
    include: {
      room: { select: { id: true, roomNumber: true } },
      reservation: { select: { id: true, bookingReference: true } },
      resolvedBy: { select: { id: true, fullName: true } },
    },
    orderBy: [{ status: 'asc' }, { severity: 'desc' }, { createdAt: 'desc' }],
    take: 50,
  });
}

export async function updateAlertStatus(
  alertId: string,
  status: AlertStatus,
  userId: string,
) {
  const existing = await prisma.operationalAlert.findUnique({ where: { id: alertId } });
  if (!existing) {
    throw new NotFoundError('Operational alert not found');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const alert = await tx.operationalAlert.update({
      where: { id: alertId },
      data: {
        status,
        resolvedById: status === AlertStatus.RESOLVED ? userId : null,
        resolvedAt: status === AlertStatus.RESOLVED ? new Date() : null,
      },
      include: {
        room: { select: { id: true, roomNumber: true } },
        reservation: { select: { id: true, bookingReference: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: 'ALERT_STATUS_UPDATED',
        resource: 'OperationalAlert',
        details: { alertId, previousStatus: existing.status, newStatus: status },
      },
    });

    return alert;
  });

  return updated;
}
