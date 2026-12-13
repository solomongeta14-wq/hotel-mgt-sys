import { AlertCategory, AlertSeverity, AlertStatus, RoomStatus } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../constants/permissions.js';
import {
  authenticate,
  requireAnyPermission,
  requirePermission,
} from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  getActivitiesDrilldown,
  getAlertsDrilldown,
  getDashboardOverview,
  getOperationsDrilldown,
  getPaymentsDrilldown,
  getRoomsDrilldown,
  resolveDateRange,
  updateAlertStatus,
} from '../services/dashboard.service.js';
import { getRevenueSummary } from '../services/revenue.service.js';
import { prisma } from '../config/prisma.js';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);
dashboardRouter.use(requirePermission(PERMISSIONS.DASHBOARD_VIEW));

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date');

const overviewQuerySchema = z.object({
  period: z.enum(['today', '7d', '30d', '90d', '365d', 'custom']).optional().default('30d'),
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  referenceDate: dateString.optional(),
});

dashboardRouter.get(
  '/overview',
  validateRequest({ query: overviewQuerySchema }),
  async (req, res, next) => {
    try {
      const query = res.locals.validated.query as z.infer<typeof overviewQuerySchema>;
      const range = resolveDateRange(query);
      const data = await getDashboardOverview(req.user!.permissions, range);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

const roomsQuerySchema = z.object({
  status: z.nativeEnum(RoomStatus).optional(),
  floor: z.coerce.number().int().min(0).max(100).optional(),
  search: z.string().max(80).optional(),
});

dashboardRouter.get(
  '/rooms',
  requirePermission(PERMISSIONS.DASHBOARD_ROOMS_VIEW),
  validateRequest({ query: roomsQuerySchema }),
  async (_req, res, next) => {
    try {
      const query = res.locals.validated.query as z.infer<typeof roomsQuerySchema>;
      const rooms = await getRoomsDrilldown(query);
      res.json({
        success: true,
        data: rooms.map((room) => ({
          ...room,
          category: {
            ...room.category,
            baseRate: Number(room.category.baseRate),
          },
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

const operationsQuerySchema = z.object({
  filter: z
    .enum(['all', 'arrivals', 'departures', 'check_ins', 'check_outs', 'pending'])
    .optional()
    .default('all'),
  referenceDate: dateString.optional(),
  search: z.string().max(80).optional(),
});

dashboardRouter.get(
  '/operations',
  requirePermission(PERMISSIONS.DASHBOARD_RESERVATIONS_VIEW),
  validateRequest({ query: operationsQuerySchema }),
  async (_req, res, next) => {
    try {
      const query = res.locals.validated.query as z.infer<typeof operationsQuerySchema>;
      const refDate = query.referenceDate
        ? new Date(`${query.referenceDate}T00:00:00.000Z`)
        : new Date();
      const rows = await getOperationsDrilldown({
        filter: query.filter,
        referenceDate: refDate,
        search: query.search,
      });
      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

dashboardRouter.get(
  '/revenue',
  requirePermission(PERMISSIONS.DASHBOARD_REVENUE_VIEW),
  validateRequest({ query: overviewQuerySchema }),
  async (_req, res, next) => {
    try {
      const query = res.locals.validated.query as z.infer<typeof overviewQuerySchema>;
      const range = resolveDateRange(query);
      const settings = await prisma.systemSetting.findFirst();
      const revenue = await getRevenueSummary(
        range.startDate,
        range.endDate,
        settings?.defaultCurrency ?? 'ETB',
      );
      res.json({ success: true, data: revenue });
    } catch (err) {
      next(err);
    }
  },
);

const paymentsQuerySchema = z.object({
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  department: z.enum(['ROOMS', 'RESTAURANT', 'POS', 'LAUNDRY', 'SERVICES']).optional(),
});

dashboardRouter.get(
  '/payments',
  requireAnyPermission([PERMISSIONS.DASHBOARD_PAYMENTS_VIEW, PERMISSIONS.DASHBOARD_REVENUE_VIEW]),
  validateRequest({ query: paymentsQuerySchema }),
  async (_req, res, next) => {
    try {
      const query = res.locals.validated.query as z.infer<typeof paymentsQuerySchema>;
      const rows = await getPaymentsDrilldown({
        startDate: query.startDate ? new Date(`${query.startDate}T00:00:00.000Z`) : undefined,
        endDate: query.endDate ? new Date(`${query.endDate}T00:00:00.000Z`) : undefined,
        department: query.department,
      });
      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

dashboardRouter.get(
  '/activities',
  requirePermission(PERMISSIONS.DASHBOARD_ACTIVITIES_VIEW),
  async (_req, res, next) => {
    try {
      const rows = await getActivitiesDrilldown();
      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

const alertsQuerySchema = z.object({
  status: z.nativeEnum(AlertStatus).optional(),
  severity: z.nativeEnum(AlertSeverity).optional(),
  category: z.nativeEnum(AlertCategory).optional(),
});

dashboardRouter.get(
  '/alerts',
  requirePermission(PERMISSIONS.DASHBOARD_ALERTS_VIEW),
  validateRequest({ query: alertsQuerySchema }),
  async (_req, res, next) => {
    try {
      const query = res.locals.validated.query as z.infer<typeof alertsQuerySchema>;
      const rows = await getAlertsDrilldown(query);
      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

const updateAlertParamsSchema = z.object({
  id: z.string().min(1),
});

const updateAlertBodySchema = z.object({
  status: z.nativeEnum(AlertStatus),
});

dashboardRouter.patch(
  '/alerts/:id',
  requirePermission(PERMISSIONS.DASHBOARD_ALERTS_MANAGE),
  validateRequest({ params: updateAlertParamsSchema, body: updateAlertBodySchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof updateAlertParamsSchema>;
      const { status } = res.locals.validated.body as z.infer<typeof updateAlertBodySchema>;
      const updated = await updateAlertStatus(id, status, req.user!.id);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);
