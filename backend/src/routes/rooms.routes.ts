import { RoomStatus } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../constants/permissions.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  assignRoomToReservation,
  createRoom,
  getRoomById,
  listAssignableReservations,
  listRoomCategories,
  listRooms,
  toggleRoomActive,
  updateRoom,
  updateRoomStatus,
} from '../services/rooms.service.js';

export const roomsRouter = Router();

roomsRouter.use(authenticate);

const listRoomsQuerySchema = z.object({
  search: z.string().max(80).optional(),
  floor: z.coerce.number().int().min(0).max(100).optional(),
  categoryId: z.string().min(1).optional(),
  minCapacity: z.coerce.number().int().min(1).max(20).optional(),
  status: z.nativeEnum(RoomStatus).optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

roomsRouter.get(
  '/',
  requirePermission(PERMISSIONS.DASHBOARD_ROOMS_VIEW),
  validateRequest({ query: listRoomsQuerySchema }),
  async (_req, res, next) => {
    try {
      const query = res.locals.validated.query as z.infer<typeof listRoomsQuerySchema>;
      const rooms = await listRooms(query);
      res.json({ success: true, data: rooms });
    } catch (err) {
      next(err);
    }
  },
);

roomsRouter.get(
  '/categories',
  requirePermission(PERMISSIONS.DASHBOARD_ROOMS_VIEW),
  async (_req, res, next) => {
    try {
      const categories = await listRoomCategories();
      res.json({ success: true, data: categories });
    } catch (err) {
      next(err);
    }
  },
);

roomsRouter.get(
  '/assignable-reservations',
  requirePermission(PERMISSIONS.ROOM_ASSIGN),
  async (_req, res, next) => {
    try {
      const reservations = await listAssignableReservations();
      res.json({ success: true, data: reservations });
    } catch (err) {
      next(err);
    }
  },
);

const idParamsSchema = z.object({
  id: z.string().min(1),
});

roomsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.DASHBOARD_ROOMS_VIEW),
  validateRequest({ params: idParamsSchema }),
  async (_req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamsSchema>;
      const room = await getRoomById(id);
      res.json({ success: true, data: room });
    } catch (err) {
      next(err);
    }
  },
);

const photoUrlSchema = z.string().url().or(z.string().startsWith('/'));

const createRoomBodySchema = z.object({
  roomNumber: z.string().trim().min(1).max(20),
  floor: z.coerce.number().int().min(0).max(100),
  building: z.string().trim().min(1).max(60).default('Main Building'),
  wing: z.string().trim().min(1).max(60).default('Main'),
  categoryId: z.string().min(1),
  capacity: z.coerce.number().int().min(1).max(20),
  bedConfiguration: z.string().trim().min(2).max(80),
  description: z.string().max(1000).optional(),
  amenities: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  facilities: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  accessibilityFeatures: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  photos: z.array(photoUrlSchema).max(10).optional(),
  status: z.nativeEnum(RoomStatus).optional(),
  notes: z.string().max(500).optional(),
});

roomsRouter.post(
  '/',
  requirePermission(PERMISSIONS.ROOM_MANAGE),
  validateRequest({ body: createRoomBodySchema }),
  async (req, res, next) => {
    try {
      const body = res.locals.validated.body as z.infer<typeof createRoomBodySchema>;
      const room = await createRoom(body, req.user!.id);
      res.status(201).json({ success: true, data: room });
    } catch (err) {
      next(err);
    }
  },
);

const updateRoomBodySchema = createRoomBodySchema.omit({ status: true }).partial();

roomsRouter.patch(
  '/:id',
  requirePermission(PERMISSIONS.ROOM_MANAGE),
  validateRequest({ params: idParamsSchema, body: updateRoomBodySchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamsSchema>;
      const body = res.locals.validated.body as z.infer<typeof updateRoomBodySchema>;
      const room = await updateRoom(id, body, req.user!.id);
      res.json({ success: true, data: room });
    } catch (err) {
      next(err);
    }
  },
);

const deactivateBodySchema = z.object({
  isActive: z.boolean(),
  reason: z.string().max(300).optional(),
});

roomsRouter.patch(
  '/:id/active',
  requirePermission(PERMISSIONS.ROOM_MANAGE),
  validateRequest({ params: idParamsSchema, body: deactivateBodySchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamsSchema>;
      const { isActive, reason } = res.locals.validated.body as z.infer<typeof deactivateBodySchema>;
      const room = await toggleRoomActive(id, isActive, reason, req.user!.id);
      res.json({ success: true, data: room });
    } catch (err) {
      next(err);
    }
  },
);

const statusBodySchema = z.object({
  status: z.nativeEnum(RoomStatus),
  reason: z.string().max(300).optional(),
});

roomsRouter.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.ROOM_STATUS_UPDATE),
  validateRequest({ params: idParamsSchema, body: statusBodySchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamsSchema>;
      const { status, reason } = res.locals.validated.body as z.infer<typeof statusBodySchema>;

      if (
        (status === RoomStatus.OUT_OF_SERVICE || status === RoomStatus.MAINTENANCE) &&
        !req.user!.permissions.includes(PERMISSIONS.ROOM_OUT_OF_SERVICE)
      ) {
        res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: `Missing required permission: ${PERMISSIONS.ROOM_OUT_OF_SERVICE}`,
          },
        });
        return;
      }

      const room = await updateRoomStatus(id, status, reason, req.user!.id);
      res.json({ success: true, data: room });
    } catch (err) {
      next(err);
    }
  },
);

const assignBodySchema = z.object({
  reservationId: z.string().min(1),
  notes: z.string().max(300).optional(),
});

roomsRouter.post(
  '/:id/assign',
  requirePermission(PERMISSIONS.ROOM_ASSIGN),
  validateRequest({ params: idParamsSchema, body: assignBodySchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamsSchema>;
      const { reservationId, notes } = res.locals.validated.body as z.infer<typeof assignBodySchema>;
      const assignment = await assignRoomToReservation(id, reservationId, notes, req.user!.id);
      res.status(201).json({ success: true, data: assignment });
    } catch (err) {
      next(err);
    }
  },
);
