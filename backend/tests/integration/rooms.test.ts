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

describe('Module 02 Room Management API Integration Tests', () => {
  let managerToken = '';
  let receptionistToken = '';
  let housekeepingToken = '';
  let accountantToken = '';

  beforeAll(async () => {
    await prisma.room.deleteMany({ where: { isSeeded: false } });
    await seedDatabase();
    managerToken = await loginAs('manager@grandhorizon.et');
    receptionistToken = await loginAs('reception@grandhorizon.et');
    housekeepingToken = await loginAs('housekeeping@grandhorizon.et');
    accountantToken = await loginAs('accountant@grandhorizon.et');
  }, 30000);

  afterAll(async () => {
    await prisma.operationalAlert.deleteMany({ where: { isSeeded: false } });
    await prisma.guestActivity.deleteMany({ where: { isSeeded: false } });
    await prisma.room.deleteMany({ where: { isSeeded: false } });
    await prisma.$disconnect();
  });

  it('lists, searches, and filters rooms by floor, capacity, category, and status', async () => {
    const allRes = await request(app)
      .get('/api/rooms')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(allRes.status).toBe(200);
    expect(allRes.body.data.length).toBe(20);

    const filteredRes = await request(app)
      .get('/api/rooms?floor=3&status=AVAILABLE')
      .set('Authorization', `Bearer ${receptionistToken}`);
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data.length).toBe(2);
    expect(filteredRes.body.data.every((r: { floor: number; status: string }) => r.floor === 3 && r.status === 'AVAILABLE')).toBe(true);

    const accForbidden = await request(app)
      .get('/api/rooms')
      .set('Authorization', `Bearer ${accountantToken}`);
    expect(accForbidden.status).toBe(403);
  });

  it('creates, updates, and prevents deactivating an occupied room', async () => {
    const catsRes = await request(app)
      .get('/api/rooms/categories')
      .set('Authorization', `Bearer ${managerToken}`);
    const categoryId = catsRes.body.data[0].id as string;

    const createRes = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        roomNumber: '601',
        floor: 6,
        building: 'Skyline Tower',
        wing: 'North',
        categoryId,
        capacity: 3,
        bedConfiguration: '1 King Bed + Sofa',
        description: 'Corner test suite',
        amenities: ['Wi-Fi', 'Espresso Machine'],
        facilities: ['Balcony'],
        accessibilityFeatures: ['Step-free entrance'],
        photos: ['https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800'],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.roomNumber).toBe('601');
    expect(createRes.body.data.isSeeded).toBe(false);

    const createdId = createRes.body.data.id as string;

    const editRes = await request(app)
      .patch(`/api/rooms/${createdId}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ capacity: 4, wing: 'South' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.capacity).toBe(4);
    expect(editRes.body.data.wing).toBe('South');

    // Receptionist cannot create/deactivate rooms
    const recCreate = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        roomNumber: '602',
        floor: 6,
        categoryId,
        capacity: 2,
        bedConfiguration: 'Queen',
      });
    expect(recCreate.status).toBe(403);

    // Deactivate newly created available room succeeds
    const deactRes = await request(app)
      .patch(`/api/rooms/${createdId}/active`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ isActive: false, reason: 'Renovation' });
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.data.isActive).toBe(false);

    // Deactivating an OCCUPIED room must fail with 409
    const occupiedRooms = await request(app)
      .get('/api/rooms?status=OCCUPIED')
      .set('Authorization', `Bearer ${managerToken}`);
    const occupiedId = occupiedRooms.body.data[0].id as string;

    const occDeact = await request(app)
      .patch(`/api/rooms/${occupiedId}/active`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ isActive: false });
    expect(occDeact.status).toBe(409);
  });

  it('tracks room status changes, requires out-of-service reason, and restricts out-of-service RBAC', async () => {
    const availRes = await request(app)
      .get('/api/rooms?status=AVAILABLE')
      .set('Authorization', `Bearer ${managerToken}`);
    const roomId = availRes.body.data[0].id as string;

    // Receptionist lacks room:out_of_service
    const recOos = await request(app)
      .patch(`/api/rooms/${roomId}/status`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ status: 'OUT_OF_SERVICE', reason: 'Plumbing leak' });
    expect(recOos.status).toBe(403);

    // Housekeeping requires reason for OUT_OF_SERVICE
    const missingReason = await request(app)
      .patch(`/api/rooms/${roomId}/status`)
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({ status: 'OUT_OF_SERVICE' });
    expect(missingReason.status).toBe(400);

    const oosRes = await request(app)
      .patch(`/api/rooms/${roomId}/status`)
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({ status: 'OUT_OF_SERVICE', reason: 'Window seal repair' });
    expect(oosRes.status).toBe(200);
    expect(oosRes.body.data.outOfServiceReason).toBe('Window seal repair');

    // Return to AVAILABLE and verify status history
    const backRes = await request(app)
      .patch(`/api/rooms/${roomId}/status`)
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({ status: 'AVAILABLE', reason: 'Repair verified and cleaned' });
    expect(backRes.status).toBe(200);
    expect(backRes.body.data.outOfServiceReason).toBeNull();

    const detailRes = await request(app)
      .get(`/api/rooms/${roomId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.statusHistory.length).toBeGreaterThanOrEqual(2);
  });

  it('assigns a room to a confirmed reservation and blocks conflicting overlapping assignments', async () => {
    const assignableRes = await request(app)
      .get('/api/rooms/assignable-reservations')
      .set('Authorization', `Bearer ${receptionistToken}`);
    expect(assignableRes.status).toBe(200);

    const unassigned = assignableRes.body.data.find(
      (r: { bookingReference: string }) => r.bookingReference === 'GH-2026-1013',
    );
    expect(unassigned).toBeDefined();

    // Find an available room (e.g., #203)
    const roomsRes = await request(app)
      .get('/api/rooms?status=AVAILABLE')
      .set('Authorization', `Bearer ${receptionistToken}`);
    const targetRoom = roomsRes.body.data.find(
      (r: { roomNumber: string }) => r.roomNumber === '203',
    );
    expect(targetRoom).toBeDefined();

    const assignOk = await request(app)
      .post(`/api/rooms/${targetRoom.id}/assign`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ reservationId: unassigned.id, notes: 'Assigned quiet room 203' });
    expect(assignOk.status).toBe(201);

    // Assigning an overlapping reservation (GH-2026-1009 overlaps tomorrow..+3d) to room 203 must fail with 409
    const overlapping = assignableRes.body.data.find(
      (r: { bookingReference: string }) => r.bookingReference === 'GH-2026-1009',
    );
    expect(overlapping).toBeDefined();

    const conflictRes = await request(app)
      .post(`/api/rooms/${targetRoom.id}/assign`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ reservationId: overlapping.id });
    expect(conflictRes.status).toBe(409);

    // Verify assignment history recorded on room 203
    const detailRes = await request(app)
      .get(`/api/rooms/${targetRoom.id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(detailRes.body.data.assignmentHistory.length).toBeGreaterThanOrEqual(1);
    expect(detailRes.body.data.status).toBe('RESERVED');
  });
});
