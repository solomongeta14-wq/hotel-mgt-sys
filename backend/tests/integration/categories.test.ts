import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { seedDatabase } from '../../prisma/seed.js';

const app = createApp();

async function loginAs(email: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({
    email,
    password: 'HotelPass123!',
  });
  expect(res.status).toBe(200);
  return res.body.data.token as string;
}

describe('Module 03 Room Categories & Pricing Integration Tests', () => {
  let managerToken = '';
  let accountantToken = '';
  let receptionistToken = '';

  beforeAll(async () => {
    await prisma.rateChangeHistory.deleteMany({});
    await prisma.rateRule.deleteMany({ where: { isSeeded: false } });
    await prisma.promotion.deleteMany({ where: { isSeeded: false } });
    await prisma.roomCategory.deleteMany({ where: { isSeeded: false } });
    await seedDatabase();
    managerToken = await loginAs('manager@grandhorizon.et');
    accountantToken = await loginAs('accountant@grandhorizon.et');
    receptionistToken = await loginAs('reception@grandhorizon.et');
  }, 30000);

  afterAll(async () => {
    await prisma.rateRule.deleteMany({ where: { isSeeded: false } });
    await prisma.promotion.deleteMany({ where: { isSeeded: false } });
    await prisma.roomCategory.deleteMany({ where: { isSeeded: false } });
    await prisma.$disconnect();
  });

  it('lists categories and computes availability quote with seasonal/weekend rules and promo code', async () => {
    const listRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${receptionistToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(4);

    const today = new Date();
    const checkIn = new Date(today.getTime() + 10 * 86400000).toISOString().slice(0, 10);
    const checkOut = new Date(today.getTime() + 13 * 86400000).toISOString().slice(0, 10);

    const quoteRes = await request(app)
      .get(
        `/api/categories/availability-quote?checkInDate=${checkIn}&checkOutDate=${checkOut}&adults=2&children=1&extraBeds=1&promoCode=HORIZON15`,
      )
      .set('Authorization', `Bearer ${receptionistToken}`);
    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.data.length).toBe(4);
    expect(quoteRes.body.data[0].quote.nights).toBe(3);
    expect(quoteRes.body.data[0].quote.appliedPromoCode).toBe('HORIZON15');
    expect(quoteRes.body.data[0].quote.discountAmount).toBeGreaterThan(0);
    expect(quoteRes.body.data[0].quote.taxAmount).toBeGreaterThan(0);
  });

  it('creates a new category, seasonal rate rule, and promotion with RBAC enforcement', async () => {
    // Receptionist cannot create categories
    const recDenied = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        code: 'TWIN-STD',
        categoryType: 'TWIN',
        name: 'Standard Twin',
        baseRate: 4200,
        maxAdults: 2,
        maxChildren: 1,
        bedType: '2 Twin Beds',
        cancellationPolicy: 'Free 24h',
      });
    expect(recDenied.status).toBe(403);

    const createCat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({
        code: 'TWIN-STD',
        categoryType: 'TWIN',
        name: 'Standard Twin',
        description: 'Two twin beds for colleagues or friends',
        baseRate: 4200,
        weeklyRate: 26000,
        maxAdults: 2,
        maxChildren: 1,
        bedType: '2 Twin Beds',
        amenities: ['Wi-Fi', 'Work Desk'],
        extraBedRate: 800,
        extraGuestRate: 1000,
        childRate: 400,
        taxRatePercent: 15,
        serviceChargePercent: 10,
        depositPercent: 25,
        cancellationPolicy: 'Free cancellation up to 24h before arrival',
      });
    expect(createCat.status).toBe(201);
    const catId = createCat.body.data.id as string;

    const createRule = await request(app)
      .post('/api/categories/rate-rules')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({
        categoryId: catId,
        name: 'Holiday Twin Override',
        ruleType: 'DATE_SPECIFIC',
        adjustmentType: 'OVERRIDE',
        adjustmentValue: 4900,
        startDate: '2026-12-25',
        endDate: '2026-12-26',
        priority: 50,
      });
    expect(createRule.status).toBe(201);

    const createPromo = await request(app)
      .post('/api/categories/promotions')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({
        code: 'TWIN10',
        name: 'Twin Room Promo',
        categoryId: catId,
        discountType: 'PERCENT',
        discountValue: 10,
        minNights: 1,
        validFrom: '2026-12-01',
        validTo: '2027-01-31',
      });
    expect(createPromo.status).toBe(201);
  });

  it('keeps rate change history and restricts pricing approvals to General Manager', async () => {
    const catsRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${accountantToken}`);
    const singleCat = catsRes.body.data.find((c: { code: string }) => c.code === 'STD-SGL');

    // Accountant proposes rate change -> stays PENDING_APPROVAL even if applyImmediately=true
    const proposeRes = await request(app)
      .post(`/api/categories/${singleCat.id}/rate-change`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({
        newBaseRate: 3500,
        reason: 'Electricity tariff increase',
        applyImmediately: true,
      });
    expect(proposeRes.status).toBe(201);
    expect(proposeRes.body.data.status).toBe('PENDING_APPROVAL');
    const changeId = proposeRes.body.data.id as string;

    // Accountant cannot approve own rate change
    const accApproveDenied = await request(app)
      .patch(`/api/categories/rate-changes/${changeId}/review`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ decision: 'APPROVED' });
    expect(accApproveDenied.status).toBe(403);

    // General Manager approves -> status APPROVED and category baseRate updated to 3500
    const mgrApprove = await request(app)
      .patch(`/api/categories/rate-changes/${changeId}/review`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ decision: 'APPROVED' });
    expect(mgrApprove.status).toBe(200);
    expect(mgrApprove.body.data.status).toBe('APPROVED');

    const refreshedCats = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${managerToken}`);
    const updatedSingle = refreshedCats.body.data.find((c: { code: string }) => c.code === 'STD-SGL');
    expect(updatedSingle.baseRate).toBe(3500);
  });
});
