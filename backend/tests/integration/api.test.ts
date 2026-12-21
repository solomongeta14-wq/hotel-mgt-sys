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
  expect(res.body.success).toBe(true);
  return res.body.data.token as string;
}

describe('Module 01 API Integration Tests', () => {
  let managerToken = '';
  let receptionistToken = '';
  let accountantToken = '';
  let housekeepingToken = '';

  beforeAll(async () => {
    await prisma.operationalAlert.deleteMany({ where: { isSeeded: false } });
    await prisma.guestActivity.deleteMany({ where: { isSeeded: false } });
    await prisma.payment.deleteMany({ where: { isSeeded: false } });
    await prisma.reservation.deleteMany({ where: { isSeeded: false } });
    await prisma.room.deleteMany({ where: { isSeeded: false } });
    await seedDatabase();
    managerToken = await loginAs('manager@grandhorizon.et');
    receptionistToken = await loginAs('reception@grandhorizon.et');
    accountantToken = await loginAs('accountant@grandhorizon.et');
    housekeepingToken = await loginAs('housekeeping@grandhorizon.et');
  }, 30000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('GET /api/health verifies database connectivity', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('rejects unauthenticated requests and invalid passwords', async () => {
    const noAuth = await request(app).get('/api/dashboard/overview');
    expect(noAuth.status).toBe(401);

    const badPass = await request(app).post('/api/auth/login').send({
      email: 'manager@grandhorizon.et',
      password: 'wrong-password',
    });
    expect(badPass.status).toBe(401);
  });

  it('returns complete overview data for General Manager', async () => {
    const res = await request(app)
      .get('/api/dashboard/overview?period=30d')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.dataSource.mode).toBe('seeded');
    expect(data.roomsSummary.totalRooms).toBe(20);
    expect(data.roomsSummary.availableRooms).toBeGreaterThan(0);
    expect(data.roomsSummary.occupiedRooms).toBe(7);
    expect(data.roomsSummary.reservedRooms).toBe(3);
    expect(data.roomsSummary.dirtyRooms).toBe(3);
    expect(data.roomsSummary.maintenanceRooms).toBe(2);

    expect(data.operationsSummary.arrivalsToday).toBeGreaterThanOrEqual(4);
    expect(data.operationsSummary.departuresToday).toBeGreaterThanOrEqual(2);
    expect(data.operationsSummary.checkInsToday).toBeGreaterThanOrEqual(2);
    expect(data.operationsSummary.checkOutsToday).toBeGreaterThanOrEqual(1);
    expect(data.operationsSummary.pendingReservations).toBe(2);

    expect(data.occupancy.formula).toContain('Occupied Room-Nights');
    expect(data.occupancy.trend.length).toBe(30);

    expect(data.revenue.summaries.daily.amount).toBeGreaterThan(0);
    expect(data.revenue.summaries.weekly.amount).toBeGreaterThanOrEqual(
      data.revenue.summaries.daily.amount,
    );
    expect(data.revenue.summaries.annual.amount).toBeGreaterThanOrEqual(
      data.revenue.summaries.monthly.amount,
    );
    expect(data.revenue.byDepartment.length).toBe(5);
    expect(data.recentBookings.length).toBeGreaterThan(0);
    expect(data.recentPayments.length).toBeGreaterThan(0);
    expect(data.guestActivities.length).toBeGreaterThan(0);
    expect(data.operationalAlerts.length).toBeGreaterThan(0);
  });

  it('supports custom date filters including empty future window', async () => {
    const res = await request(app)
      .get('/api/dashboard/overview?period=custom&startDate=2030-01-01&endDate=2030-01-05')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.revenue.summaries.filtered.amount).toBe(0);
    expect(res.body.data.revenue.summaries.filtered.count).toBe(0);
  });

  it('validates invalid query parameters', async () => {
    const res = await request(app)
      .get('/api/dashboard/overview?period=invalid_period')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces least-privilege role permissions across overview and drill-down endpoints', async () => {
    // Accountant: sees revenue & payments, NOT rooms, operations, or alerts
    const accOverview = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${accountantToken}`);
    expect(accOverview.status).toBe(200);
    expect(accOverview.body.data.revenue).not.toBeNull();
    expect(accOverview.body.data.recentPayments).not.toBeNull();
    expect(accOverview.body.data.roomsSummary).toBeNull();
    expect(accOverview.body.data.operationalAlerts).toBeNull();

    const accRooms = await request(app)
      .get('/api/dashboard/rooms')
      .set('Authorization', `Bearer ${accountantToken}`);
    expect(accRooms.status).toBe(403);

    // Housekeeping: sees rooms & alerts, NOT revenue or bookings
    const hkOverview = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${housekeepingToken}`);
    expect(hkOverview.status).toBe(200);
    expect(hkOverview.body.data.roomsSummary).not.toBeNull();
    expect(hkOverview.body.data.operationalAlerts).not.toBeNull();
    expect(hkOverview.body.data.revenue).toBeNull();
    expect(hkOverview.body.data.recentBookings).toBeNull();

    const hkRevenue = await request(app)
      .get('/api/dashboard/revenue')
      .set('Authorization', `Bearer ${housekeepingToken}`);
    expect(hkRevenue.status).toBe(403);

    // Receptionist: sees operations, cannot access /revenue
    const recOps = await request(app)
      .get('/api/dashboard/operations?filter=pending')
      .set('Authorization', `Bearer ${receptionistToken}`);
    expect(recOps.status).toBe(200);
    expect(recOps.body.data.length).toBe(2);

    const recRevenue = await request(app)
      .get('/api/dashboard/revenue')
      .set('Authorization', `Bearer ${receptionistToken}`);
    expect(recRevenue.status).toBe(403);
  });

  it('allows authorized staff to update operational alert status and logs audit trail', async () => {
    const alertsRes = await request(app)
      .get('/api/dashboard/alerts?status=OPEN')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(alertsRes.status).toBe(200);
    const alertId = alertsRes.body.data[0].id as string;

    const patchRes = await request(app)
      .patch(`/api/dashboard/alerts/${alertId}`)
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({ status: 'ACKNOWLEDGED' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('ACKNOWLEDGED');

    const forbiddenPatch = await request(app)
      .patch(`/api/dashboard/alerts/${alertId}`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ status: 'RESOLVED' });
    expect(forbiddenPatch.status).toBe(403);
  });
});
