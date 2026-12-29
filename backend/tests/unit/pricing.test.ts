import { AdjustmentType, RateRuleType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { calculateStayQuote } from '../../src/services/pricing.service.js';

const BASE_CATEGORY = {
  id: 'cat-deluxe',
  baseRate: 5000,
  weeklyRate: 30000,
  monthlyRate: 110000,
  maxAdults: 2,
  maxChildren: 1,
  extraBedRate: 1000,
  extraGuestRate: 1200,
  childRate: 500,
  taxRatePercent: 15,
  serviceChargePercent: 10,
  depositPercent: 30,
  cancellationPolicy: 'Free cancellation 48h prior',
};

describe('Pricing Engine Quote Calculator', () => {
  it('applies weekend surcharge, extra guest, child, extra bed, promo, taxes, and deposit', () => {
    // 2026-12-18 is Friday (dow 5), 2026-12-19 is Saturday (dow 6)
    const quote = calculateStayQuote({
      category: BASE_CATEGORY,
      rules: [
        {
          id: 'r1',
          name: 'Weekend +20%',
          ruleType: RateRuleType.WEEKEND,
          adjustmentType: AdjustmentType.PERCENT,
          adjustmentValue: 20,
          startDate: null,
          endDate: null,
          daysOfWeek: [5, 6],
          priority: 10,
          isActive: true,
        },
      ],
      promotion: {
        code: 'SAVE10',
        name: '10% Off',
        categoryId: null,
        discountType: AdjustmentType.PERCENT,
        discountValue: 10,
        minNights: 2,
        validFrom: new Date('2026-12-01T00:00:00Z'),
        validTo: new Date('2026-12-31T23:59:59Z'),
        isActive: true,
      },
      checkInDate: new Date('2026-12-18T14:00:00Z'),
      checkOutDate: new Date('2026-12-20T12:00:00Z'),
      adults: 3, // 1 extra adult
      children: 1,
      extraBeds: 1,
    });

    expect(quote.nights).toBe(2);
    expect(quote.pricingPlan).toBe('NIGHTLY');
    // 2 weekend nights at 6000 = 12000
    expect(quote.roomSubtotal).toBe(12000);
    // extra adult: 1*1200*2 = 2400; child: 1*500*2 = 1000; extraBed: 1*1000*2 = 2000
    expect(quote.extraGuestCharge).toBe(2400);
    expect(quote.childCharge).toBe(1000);
    expect(quote.extraBedCharge).toBe(2000);
    // pre-discount = 17400; 10% = 1740; net = 15660
    expect(quote.discountAmount).toBe(1740);
    expect(quote.netSubtotal).toBe(15660);
    // tax 15% = 2349, service 10% = 1566 => grandTotal = 19575
    expect(quote.taxAmount).toBe(2349);
    expect(quote.serviceChargeAmount).toBe(1566);
    expect(quote.grandTotal).toBe(19575);
    expect(quote.depositRequired).toBe(5872.5);
  });

  it('selects weekly package rate when cheaper than nightly sum for 7+ nights', () => {
    const quote = calculateStayQuote({
      category: BASE_CATEGORY,
      rules: [],
      checkInDate: new Date('2026-12-14T14:00:00Z'),
      checkOutDate: new Date('2026-12-21T12:00:00Z'),
      adults: 2,
      children: 0,
      extraBeds: 0,
    });

    expect(quote.nights).toBe(7);
    expect(quote.pricingPlan).toBe('WEEKLY');
    expect(quote.roomSubtotal).toBe(30000);
  });
});
