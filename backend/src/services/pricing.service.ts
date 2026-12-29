import { AdjustmentType, RateRuleType } from '@prisma/client';

export interface PricingRuleInput {
  id: string;
  name: string;
  ruleType: RateRuleType;
  adjustmentType: AdjustmentType;
  adjustmentValue: number;
  startDate: Date | null;
  endDate: Date | null;
  daysOfWeek: number[];
  priority: number;
  isActive: boolean;
}

export interface PromotionInput {
  code: string;
  name: string;
  categoryId: string | null;
  discountType: AdjustmentType;
  discountValue: number;
  minNights: number;
  validFrom: Date;
  validTo: Date;
  isActive: boolean;
}

export interface CategoryPricingInput {
  id: string;
  baseRate: number;
  weeklyRate: number | null;
  monthlyRate: number | null;
  maxAdults: number;
  maxChildren: number;
  extraBedRate: number;
  extraGuestRate: number;
  childRate: number;
  taxRatePercent: number;
  serviceChargePercent: number;
  depositPercent: number;
  cancellationPolicy: string;
}

export interface NightlyRateBreakdown {
  date: string;
  baseRate: number;
  appliedRuleName: string | null;
  ruleType: RateRuleType | null;
  nightlyRate: number;
}

export interface StayQuoteResult {
  nights: number;
  pricingPlan: 'NIGHTLY' | 'WEEKLY' | 'MONTHLY';
  roomSubtotal: number;
  extraGuestCharge: number;
  childCharge: number;
  extraBedCharge: number;
  discountAmount: number;
  appliedPromoCode: string | null;
  netSubtotal: number;
  taxAmount: number;
  serviceChargeAmount: number;
  grandTotal: number;
  depositRequired: number;
  depositPercent: number;
  taxRatePercent: number;
  serviceChargePercent: number;
  cancellationPolicy: string;
  nightlyBreakdown: NightlyRateBreakdown[];
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function matchesRuleForDay(rule: PricingRuleInput, dayUtc: Date): boolean {
  if (!rule.isActive) return false;
  if (rule.ruleType === RateRuleType.WEEKEND) {
    const dow = dayUtc.getUTCDay();
    const targetDays = rule.daysOfWeek.length > 0 ? rule.daysOfWeek : [5, 6];
    return targetDays.includes(dow);
  }

  if (rule.startDate && rule.endDate) {
    const dayStart = Date.UTC(dayUtc.getUTCFullYear(), dayUtc.getUTCMonth(), dayUtc.getUTCDate());
    const ruleStart = Date.UTC(
      rule.startDate.getUTCFullYear(),
      rule.startDate.getUTCMonth(),
      rule.startDate.getUTCDate(),
    );
    const ruleEnd = Date.UTC(
      rule.endDate.getUTCFullYear(),
      rule.endDate.getUTCMonth(),
      rule.endDate.getUTCDate(),
    );
    return dayStart >= ruleStart && dayStart <= ruleEnd;
  }

  return false;
}

function applyRuleAdjustment(
  baseRate: number,
  adjustmentType: AdjustmentType,
  value: number,
): number {
  switch (adjustmentType) {
    case AdjustmentType.PERCENT:
      return Math.max(0, round2(baseRate * (1 + value / 100)));
    case AdjustmentType.FIXED:
      return Math.max(0, round2(baseRate + value));
    case AdjustmentType.OVERRIDE:
      return Math.max(0, round2(value));
  }
}

export function calculateStayQuote(params: {
  category: CategoryPricingInput;
  rules: PricingRuleInput[];
  promotion?: PromotionInput | null;
  checkInDate: Date;
  checkOutDate: Date;
  adults: number;
  children: number;
  extraBeds: number;
}): StayQuoteResult {
  const startUtc = new Date(
    Date.UTC(
      params.checkInDate.getUTCFullYear(),
      params.checkInDate.getUTCMonth(),
      params.checkInDate.getUTCDate(),
    ),
  );
  const endUtc = new Date(
    Date.UTC(
      params.checkOutDate.getUTCFullYear(),
      params.checkOutDate.getUTCMonth(),
      params.checkOutDate.getUTCDate(),
    ),
  );

  const msPerDay = 24 * 60 * 60 * 1000;
  const nights = Math.max(1, Math.round((endUtc.getTime() - startUtc.getTime()) / msPerDay));

  const sortedRules = [...params.rules].sort((a, b) => b.priority - a.priority);
  const nightlyBreakdown: NightlyRateBreakdown[] = [];
  let dynamicNightlySum = 0;

  for (let i = 0; i < nights; i += 1) {
    const day = new Date(startUtc.getTime() + i * msPerDay);
    const matching = sortedRules.find((r) => matchesRuleForDay(r, day));
    const nightlyRate = matching
      ? applyRuleAdjustment(
          params.category.baseRate,
          matching.adjustmentType,
          matching.adjustmentValue,
        )
      : round2(params.category.baseRate);

    dynamicNightlySum = round2(dynamicNightlySum + nightlyRate);
    nightlyBreakdown.push({
      date: day.toISOString().slice(0, 10),
      baseRate: round2(params.category.baseRate),
      appliedRuleName: matching?.name ?? null,
      ruleType: matching?.ruleType ?? null,
      nightlyRate,
    });
  }

  let pricingPlan: 'NIGHTLY' | 'WEEKLY' | 'MONTHLY' = 'NIGHTLY';
  let roomSubtotal = dynamicNightlySum;

  if (nights >= 30 && params.category.monthlyRate !== null && params.category.monthlyRate > 0) {
    const months = Math.floor(nights / 30);
    const remNights = nights % 30;
    const monthlyTotal = round2(
      months * params.category.monthlyRate + remNights * params.category.baseRate,
    );
    if (monthlyTotal < roomSubtotal) {
      roomSubtotal = monthlyTotal;
      pricingPlan = 'MONTHLY';
    }
  } else if (nights >= 7 && params.category.weeklyRate !== null && params.category.weeklyRate > 0) {
    const weeks = Math.floor(nights / 7);
    const remNights = nights % 7;
    const weeklyTotal = round2(
      weeks * params.category.weeklyRate + remNights * params.category.baseRate,
    );
    if (weeklyTotal < roomSubtotal) {
      roomSubtotal = weeklyTotal;
      pricingPlan = 'WEEKLY';
    }
  }

  const extraAdults = Math.max(0, params.adults - params.category.maxAdults);
  const extraGuestCharge = round2(extraAdults * params.category.extraGuestRate * nights);
  const childCharge = round2(Math.max(0, params.children) * params.category.childRate * nights);
  const extraBedCharge = round2(Math.max(0, params.extraBeds) * params.category.extraBedRate * nights);

  const preDiscountSubtotal = round2(roomSubtotal + extraGuestCharge + childCharge + extraBedCharge);

  let discountAmount = 0;
  let appliedPromoCode: string | null = null;
  const promo = params.promotion;
  if (
    promo &&
    promo.isActive &&
    nights >= promo.minNights &&
    (promo.categoryId === null || promo.categoryId === params.category.id) &&
    startUtc >=
      new Date(
        Date.UTC(
          promo.validFrom.getUTCFullYear(),
          promo.validFrom.getUTCMonth(),
          promo.validFrom.getUTCDate(),
        ),
      ) &&
    startUtc <=
      new Date(
        Date.UTC(
          promo.validTo.getUTCFullYear(),
          promo.validTo.getUTCMonth(),
          promo.validTo.getUTCDate(),
        ),
      )
  ) {
    appliedPromoCode = promo.code;
    if (promo.discountType === AdjustmentType.PERCENT) {
      discountAmount = round2((preDiscountSubtotal * promo.discountValue) / 100);
    } else if (promo.discountType === AdjustmentType.FIXED) {
      discountAmount = round2(Math.min(preDiscountSubtotal, promo.discountValue));
    }
  }

  const netSubtotal = round2(Math.max(0, preDiscountSubtotal - discountAmount));
  const taxAmount = round2((netSubtotal * params.category.taxRatePercent) / 100);
  const serviceChargeAmount = round2((netSubtotal * params.category.serviceChargePercent) / 100);
  const grandTotal = round2(netSubtotal + taxAmount + serviceChargeAmount);
  const depositRequired = round2((grandTotal * params.category.depositPercent) / 100);

  return {
    nights,
    pricingPlan,
    roomSubtotal,
    extraGuestCharge,
    childCharge,
    extraBedCharge,
    discountAmount,
    appliedPromoCode,
    netSubtotal,
    taxAmount,
    serviceChargeAmount,
    grandTotal,
    depositRequired,
    depositPercent: round2(params.category.depositPercent),
    taxRatePercent: round2(params.category.taxRatePercent),
    serviceChargePercent: round2(params.category.serviceChargePercent),
    cancellationPolicy: params.category.cancellationPolicy,
    nightlyBreakdown,
  };
}
