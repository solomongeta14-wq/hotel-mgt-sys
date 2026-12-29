import {
  AdjustmentType,
  RateChangeStatus,
  RateRuleType,
  ReservationStatus,
  RoomStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';
import { calculateStayQuote } from './pricing.service.js';

function serializeCategory(cat: {
  id: string;
  code: string;
  categoryType: string;
  name: string;
  description: string | null;
  baseRate: unknown;
  weeklyRate: unknown;
  monthlyRate: unknown;
  maxAdults: number;
  maxChildren: number;
  bedType: string;
  amenities: string[];
  extraBedRate: unknown;
  extraGuestRate: unknown;
  childRate: unknown;
  taxRatePercent: unknown;
  serviceChargePercent: unknown;
  depositPercent: unknown;
  cancellationPolicy: string;
  isActive: boolean;
  isSeeded: boolean;
  _count?: { rooms: number };
}) {
  return {
    ...cat,
    baseRate: Number(cat.baseRate),
    weeklyRate: cat.weeklyRate !== null ? Number(cat.weeklyRate) : null,
    monthlyRate: cat.monthlyRate !== null ? Number(cat.monthlyRate) : null,
    extraBedRate: Number(cat.extraBedRate),
    extraGuestRate: Number(cat.extraGuestRate),
    childRate: Number(cat.childRate),
    taxRatePercent: Number(cat.taxRatePercent),
    serviceChargePercent: Number(cat.serviceChargePercent),
    depositPercent: Number(cat.depositPercent),
  };
}

export async function listCategories(includeInactive = false) {
  const rows = await prisma.roomCategory.findMany({
    where: includeInactive ? {} : { isActive: true },
    include: {
      _count: { select: { rooms: true } },
    },
    orderBy: { baseRate: 'asc' },
  });
  return rows.map(serializeCategory);
}

export async function createCategory(
  input: {
    code: string;
    categoryType: string;
    name: string;
    description?: string;
    baseRate: number;
    weeklyRate?: number | null;
    monthlyRate?: number | null;
    maxAdults: number;
    maxChildren: number;
    bedType: string;
    amenities?: string[];
    extraBedRate: number;
    extraGuestRate: number;
    childRate: number;
    taxRatePercent: number;
    serviceChargePercent: number;
    depositPercent: number;
    cancellationPolicy: string;
  },
  userId: string,
) {
  const existing = await prisma.roomCategory.findUnique({ where: { code: input.code.trim().toUpperCase() } });
  if (existing) {
    throw new ConflictError(`Category code ${input.code} already exists`);
  }

  const created = await prisma.$transaction(async (tx) => {
    const cat = await tx.roomCategory.create({
      data: {
        code: input.code.trim().toUpperCase(),
        categoryType: input.categoryType.trim().toUpperCase(),
        name: input.name.trim(),
        description: input.description?.trim() ?? null,
        baseRate: input.baseRate,
        weeklyRate: input.weeklyRate ?? null,
        monthlyRate: input.monthlyRate ?? null,
        maxAdults: input.maxAdults,
        maxChildren: input.maxChildren,
        bedType: input.bedType.trim(),
        amenities: input.amenities ?? [],
        extraBedRate: input.extraBedRate,
        extraGuestRate: input.extraGuestRate,
        childRate: input.childRate,
        taxRatePercent: input.taxRatePercent,
        serviceChargePercent: input.serviceChargePercent,
        depositPercent: input.depositPercent,
        cancellationPolicy: input.cancellationPolicy.trim(),
        isSeeded: false,
      },
      include: { _count: { select: { rooms: true } } },
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: 'CATEGORY_CREATED',
        resource: 'RoomCategory',
        details: { categoryId: cat.id, code: cat.code, baseRate: input.baseRate },
      },
    });

    return cat;
  });

  return serializeCategory(created);
}

export async function updateCategoryDetails(
  id: string,
  input: {
    name?: string;
    categoryType?: string;
    description?: string;
    maxAdults?: number;
    maxChildren?: number;
    bedType?: string;
    amenities?: string[];
    extraBedRate?: number;
    extraGuestRate?: number;
    childRate?: number;
    taxRatePercent?: number;
    serviceChargePercent?: number;
    depositPercent?: number;
    cancellationPolicy?: string;
    isActive?: boolean;
  },
  userId: string,
) {
  const existing = await prisma.roomCategory.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Room category not found');

  const updated = await prisma.$transaction(async (tx) => {
    const cat = await tx.roomCategory.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.categoryType !== undefined
          ? { categoryType: input.categoryType.trim().toUpperCase() }
          : {}),
        ...(input.description !== undefined ? { description: input.description.trim() || null } : {}),
        ...(input.maxAdults !== undefined ? { maxAdults: input.maxAdults } : {}),
        ...(input.maxChildren !== undefined ? { maxChildren: input.maxChildren } : {}),
        ...(input.bedType !== undefined ? { bedType: input.bedType.trim() } : {}),
        ...(input.amenities !== undefined ? { amenities: input.amenities } : {}),
        ...(input.extraBedRate !== undefined ? { extraBedRate: input.extraBedRate } : {}),
        ...(input.extraGuestRate !== undefined ? { extraGuestRate: input.extraGuestRate } : {}),
        ...(input.childRate !== undefined ? { childRate: input.childRate } : {}),
        ...(input.taxRatePercent !== undefined ? { taxRatePercent: input.taxRatePercent } : {}),
        ...(input.serviceChargePercent !== undefined
          ? { serviceChargePercent: input.serviceChargePercent }
          : {}),
        ...(input.depositPercent !== undefined ? { depositPercent: input.depositPercent } : {}),
        ...(input.cancellationPolicy !== undefined
          ? { cancellationPolicy: input.cancellationPolicy.trim() }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: { _count: { select: { rooms: true } } },
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: 'CATEGORY_UPDATED',
        resource: 'RoomCategory',
        details: { categoryId: cat.id, code: cat.code },
      },
    });

    return cat;
  });

  return serializeCategory(updated);
}

export async function listRateRules(categoryId?: string) {
  const rows = await prisma.rateRule.findMany({
    where: categoryId ? { categoryId } : {},
    include: {
      category: { select: { id: true, code: true, name: true } },
    },
    orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
  });

  return rows.map((r) => ({
    ...r,
    adjustmentValue: Number(r.adjustmentValue),
  }));
}

export async function createRateRule(
  input: {
    categoryId: string;
    name: string;
    ruleType: RateRuleType;
    adjustmentType: AdjustmentType;
    adjustmentValue: number;
    startDate?: string;
    endDate?: string;
    daysOfWeek?: number[];
    priority?: number;
  },
  userId: string,
) {
  const cat = await prisma.roomCategory.findUnique({ where: { id: input.categoryId } });
  if (!cat) throw new NotFoundError('Room category not found');

  if (input.ruleType !== RateRuleType.WEEKEND && (!input.startDate || !input.endDate)) {
    throw new ValidationError('Start date and end date are required for seasonal/holiday/date-specific rules');
  }

  const rule = await prisma.rateRule.create({
    data: {
      categoryId: input.categoryId,
      name: input.name.trim(),
      ruleType: input.ruleType,
      adjustmentType: input.adjustmentType,
      adjustmentValue: input.adjustmentValue,
      startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null,
      endDate: input.endDate ? new Date(`${input.endDate}T23:59:59.999Z`) : null,
      daysOfWeek: input.daysOfWeek ?? [],
      priority: input.priority ?? 10,
      isActive: true,
      isSeeded: false,
    },
    include: { category: { select: { id: true, code: true, name: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId,
      action: 'RATE_RULE_CREATED',
      resource: 'RateRule',
      details: { ruleId: rule.id, categoryId: input.categoryId, name: rule.name },
    },
  });

  return { ...rule, adjustmentValue: Number(rule.adjustmentValue) };
}

export async function toggleRateRule(id: string, isActive: boolean, userId: string) {
  const existing = await prisma.rateRule.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Rate rule not found');

  const updated = await prisma.rateRule.update({
    where: { id },
    data: { isActive },
    include: { category: { select: { id: true, code: true, name: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId,
      action: 'RATE_RULE_TOGGLED',
      resource: 'RateRule',
      details: { ruleId: id, isActive },
    },
  });

  return { ...updated, adjustmentValue: Number(updated.adjustmentValue) };
}

export async function listPromotions() {
  const rows = await prisma.promotion.findMany({
    include: { category: { select: { id: true, code: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map((p) => ({ ...p, discountValue: Number(p.discountValue) }));
}

export async function createPromotion(
  input: {
    code: string;
    name: string;
    categoryId?: string | null;
    discountType: AdjustmentType;
    discountValue: number;
    minNights: number;
    validFrom: string;
    validTo: string;
  },
  userId: string,
) {
  const codeUpper = input.code.trim().toUpperCase();
  const dup = await prisma.promotion.findUnique({ where: { code: codeUpper } });
  if (dup) throw new ConflictError(`Promotion code ${codeUpper} already exists`);

  const created = await prisma.promotion.create({
    data: {
      code: codeUpper,
      name: input.name.trim(),
      categoryId: input.categoryId || null,
      discountType: input.discountType,
      discountValue: input.discountValue,
      minNights: input.minNights,
      validFrom: new Date(`${input.validFrom}T00:00:00.000Z`),
      validTo: new Date(`${input.validTo}T23:59:59.999Z`),
      isActive: true,
      isSeeded: false,
    },
    include: { category: { select: { id: true, code: true, name: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId,
      action: 'PROMOTION_CREATED',
      resource: 'Promotion',
      details: { promotionId: created.id, code: created.code },
    },
  });

  return { ...created, discountValue: Number(created.discountValue) };
}

export async function requestRateChange(
  categoryId: string,
  input: {
    newBaseRate: number;
    newWeeklyRate?: number | null;
    newMonthlyRate?: number | null;
    reason: string;
    applyImmediately?: boolean;
  },
  userId: string,
  canApprove: boolean,
) {
  const cat = await prisma.roomCategory.findUnique({ where: { id: categoryId } });
  if (!cat) throw new NotFoundError('Room category not found');

  const autoApprove = Boolean(input.applyImmediately && canApprove);

  const change = await prisma.$transaction(async (tx) => {
    const record = await tx.rateChangeHistory.create({
      data: {
        categoryId,
        previousBaseRate: cat.baseRate,
        newBaseRate: input.newBaseRate,
        previousWeeklyRate: cat.weeklyRate,
        newWeeklyRate: input.newWeeklyRate ?? cat.weeklyRate,
        previousMonthlyRate: cat.monthlyRate,
        newMonthlyRate: input.newMonthlyRate ?? cat.monthlyRate,
        reason: input.reason.trim(),
        status: autoApprove ? RateChangeStatus.APPROVED : RateChangeStatus.PENDING_APPROVAL,
        requestedById: userId,
        ...(autoApprove ? { approvedById: userId, approvedAt: new Date() } : {}),
      },
      include: {
        category: { select: { id: true, code: true, name: true } },
        requestedBy: { select: { id: true, fullName: true } },
        approvedBy: { select: { id: true, fullName: true } },
      },
    });

    if (autoApprove) {
      await tx.roomCategory.update({
        where: { id: categoryId },
        data: {
          baseRate: input.newBaseRate,
          weeklyRate: input.newWeeklyRate ?? cat.weeklyRate,
          monthlyRate: input.newMonthlyRate ?? cat.monthlyRate,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId,
        action: autoApprove ? 'RATE_CHANGE_APPLIED' : 'RATE_CHANGE_REQUESTED',
        resource: 'RateChangeHistory',
        details: { rateChangeId: record.id, categoryId, newBaseRate: input.newBaseRate },
      },
    });

    return record;
  });

  return {
    ...change,
    previousBaseRate: Number(change.previousBaseRate),
    newBaseRate: Number(change.newBaseRate),
    previousWeeklyRate: change.previousWeeklyRate !== null ? Number(change.previousWeeklyRate) : null,
    newWeeklyRate: change.newWeeklyRate !== null ? Number(change.newWeeklyRate) : null,
    previousMonthlyRate:
      change.previousMonthlyRate !== null ? Number(change.previousMonthlyRate) : null,
    newMonthlyRate: change.newMonthlyRate !== null ? Number(change.newMonthlyRate) : null,
  };
}

export async function reviewRateChange(
  changeId: string,
  decision: 'APPROVED' | 'REJECTED',
  userId: string,
) {
  const existing = await prisma.rateChangeHistory.findUnique({ where: { id: changeId } });
  if (!existing) throw new NotFoundError('Rate change request not found');
  if (existing.status !== RateChangeStatus.PENDING_APPROVAL) {
    throw new ConflictError(`Rate change request has already been ${existing.status}`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.rateChangeHistory.update({
      where: { id: changeId },
      data: {
        status: decision === 'APPROVED' ? RateChangeStatus.APPROVED : RateChangeStatus.REJECTED,
        approvedById: userId,
        approvedAt: new Date(),
      },
      include: {
        category: { select: { id: true, code: true, name: true } },
        requestedBy: { select: { id: true, fullName: true } },
        approvedBy: { select: { id: true, fullName: true } },
      },
    });

    if (decision === 'APPROVED') {
      await tx.roomCategory.update({
        where: { id: existing.categoryId },
        data: {
          baseRate: existing.newBaseRate,
          weeklyRate: existing.newWeeklyRate,
          monthlyRate: existing.newMonthlyRate,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId,
        action: `RATE_CHANGE_${decision}`,
        resource: 'RateChangeHistory',
        details: { rateChangeId: changeId, categoryId: existing.categoryId, decision },
      },
    });

    return record;
  });

  return {
    ...updated,
    previousBaseRate: Number(updated.previousBaseRate),
    newBaseRate: Number(updated.newBaseRate),
    previousWeeklyRate: updated.previousWeeklyRate !== null ? Number(updated.previousWeeklyRate) : null,
    newWeeklyRate: updated.newWeeklyRate !== null ? Number(updated.newWeeklyRate) : null,
    previousMonthlyRate:
      updated.previousMonthlyRate !== null ? Number(updated.previousMonthlyRate) : null,
    newMonthlyRate: updated.newMonthlyRate !== null ? Number(updated.newMonthlyRate) : null,
  };
}

export async function listRateChangeHistory() {
  const rows = await prisma.rateChangeHistory.findMany({
    include: {
      category: { select: { id: true, code: true, name: true } },
      requestedBy: { select: { id: true, fullName: true } },
      approvedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return rows.map((r) => ({
    ...r,
    previousBaseRate: Number(r.previousBaseRate),
    newBaseRate: Number(r.newBaseRate),
    previousWeeklyRate: r.previousWeeklyRate !== null ? Number(r.previousWeeklyRate) : null,
    newWeeklyRate: r.newWeeklyRate !== null ? Number(r.newWeeklyRate) : null,
    previousMonthlyRate: r.previousMonthlyRate !== null ? Number(r.previousMonthlyRate) : null,
    newMonthlyRate: r.newMonthlyRate !== null ? Number(r.newMonthlyRate) : null,
  }));
}

export async function getAvailabilityAndQuotes(params: {
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  extraBeds: number;
  promoCode?: string;
}) {
  const checkIn = new Date(`${params.checkInDate}T14:00:00.000Z`);
  const checkOut = new Date(`${params.checkOutDate}T12:00:00.000Z`);
  if (checkOut <= checkIn) {
    throw new ValidationError('Check-out date must be after check-in date');
  }

  const [categories, promo] = await Promise.all([
    prisma.roomCategory.findMany({
      where: { isActive: true },
      include: {
        rateRules: { where: { isActive: true } },
        rooms: {
          where: {
            isActive: true,
            status: { notIn: [RoomStatus.OUT_OF_SERVICE, RoomStatus.MAINTENANCE] },
          },
          select: { id: true },
        },
        reservations: {
          where: {
            status: {
              in: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN],
            },
            checkInDate: { lt: checkOut },
            checkOutDate: { gt: checkIn },
          },
          select: { id: true },
        },
      },
      orderBy: { baseRate: 'asc' },
    }),
    params.promoCode
      ? prisma.promotion.findUnique({ where: { code: params.promoCode.trim().toUpperCase() } })
      : Promise.resolve(null),
  ]);

  const promoInput = promo
    ? {
        ...promo,
        discountValue: Number(promo.discountValue),
      }
    : null;

  return categories.map((cat) => {
    const operationalRoomCount = cat.rooms.length;
    const conflictingReservations = cat.reservations.length;
    const availableCount = Math.max(0, operationalRoomCount - conflictingReservations);

    const catPricing = {
      id: cat.id,
      baseRate: Number(cat.baseRate),
      weeklyRate: cat.weeklyRate !== null ? Number(cat.weeklyRate) : null,
      monthlyRate: cat.monthlyRate !== null ? Number(cat.monthlyRate) : null,
      maxAdults: cat.maxAdults,
      maxChildren: cat.maxChildren,
      extraBedRate: Number(cat.extraBedRate),
      extraGuestRate: Number(cat.extraGuestRate),
      childRate: Number(cat.childRate),
      taxRatePercent: Number(cat.taxRatePercent),
      serviceChargePercent: Number(cat.serviceChargePercent),
      depositPercent: Number(cat.depositPercent),
      cancellationPolicy: cat.cancellationPolicy,
    };

    const rules = cat.rateRules.map((r) => ({
      ...r,
      adjustmentValue: Number(r.adjustmentValue),
    }));

    const quote = calculateStayQuote({
      category: catPricing,
      rules,
      promotion: promoInput,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      adults: params.adults,
      children: params.children,
      extraBeds: params.extraBeds,
    });

    return {
      category: serializeCategory(cat),
      operationalRoomCount,
      availableCount,
      quote,
    };
  });
}
