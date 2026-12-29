import { AdjustmentType, RateRuleType } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../constants/permissions.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createCategory,
  createPromotion,
  createRateRule,
  getAvailabilityAndQuotes,
  listCategories,
  listPromotions,
  listRateChangeHistory,
  listRateRules,
  requestRateChange,
  reviewRateChange,
  toggleRateRule,
  updateCategoryDetails,
} from '../services/categories.service.js';

export const categoriesRouter = Router();

categoriesRouter.use(authenticate);

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

categoriesRouter.get(
  '/',
  requirePermission(PERMISSIONS.CATEGORY_VIEW),
  async (req, res, next) => {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const rows = await listCategories(includeInactive);
      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

const quoteQuerySchema = z.object({
  checkInDate: dateStr,
  checkOutDate: dateStr,
  adults: z.coerce.number().int().min(1).max(10).default(2),
  children: z.coerce.number().int().min(0).max(10).default(0),
  extraBeds: z.coerce.number().int().min(0).max(5).default(0),
  promoCode: z.string().max(40).optional(),
});

categoriesRouter.get(
  '/availability-quote',
  requirePermission(PERMISSIONS.CATEGORY_VIEW),
  validateRequest({ query: quoteQuerySchema }),
  async (_req, res, next) => {
    try {
      const query = res.locals.validated.query as z.infer<typeof quoteQuerySchema>;
      const data = await getAvailabilityAndQuotes(query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

const createCategoryBodySchema = z.object({
  code: z.string().trim().min(2).max(24),
  categoryType: z.string().trim().min(2).max(30).default('DOUBLE'),
  name: z.string().trim().min(2).max(80),
  description: z.string().max(1000).optional(),
  baseRate: z.coerce.number().positive(),
  weeklyRate: z.coerce.number().positive().nullable().optional(),
  monthlyRate: z.coerce.number().positive().nullable().optional(),
  maxAdults: z.coerce.number().int().min(1).max(12),
  maxChildren: z.coerce.number().int().min(0).max(12),
  bedType: z.string().trim().min(2).max(60),
  amenities: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  extraBedRate: z.coerce.number().min(0).default(0),
  extraGuestRate: z.coerce.number().min(0).default(0),
  childRate: z.coerce.number().min(0).default(0),
  taxRatePercent: z.coerce.number().min(0).max(100).default(15),
  serviceChargePercent: z.coerce.number().min(0).max(100).default(10),
  depositPercent: z.coerce.number().min(0).max(100).default(30),
  cancellationPolicy: z.string().trim().min(4).max(400),
});

categoriesRouter.post(
  '/',
  requirePermission(PERMISSIONS.CATEGORY_MANAGE),
  validateRequest({ body: createCategoryBodySchema }),
  async (req, res, next) => {
    try {
      const body = res.locals.validated.body as z.infer<typeof createCategoryBodySchema>;
      const created = await createCategory(body, req.user!.id);
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  },
);

const idParamSchema = z.object({ id: z.string().min(1) });

const updateCategoryBodySchema = createCategoryBodySchema
  .omit({ code: true, baseRate: true, weeklyRate: true, monthlyRate: true })
  .extend({ isActive: z.boolean().optional() })
  .partial();

categoriesRouter.patch(
  '/:id',
  requirePermission(PERMISSIONS.CATEGORY_MANAGE),
  validateRequest({ params: idParamSchema, body: updateCategoryBodySchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamSchema>;
      const body = res.locals.validated.body as z.infer<typeof updateCategoryBodySchema>;
      const updated = await updateCategoryDetails(id, body, req.user!.id);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);

categoriesRouter.get(
  '/rate-rules',
  requirePermission(PERMISSIONS.CATEGORY_VIEW),
  async (req, res, next) => {
    try {
      const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined;
      const rows = await listRateRules(categoryId);
      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

const createRuleSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  ruleType: z.nativeEnum(RateRuleType),
  adjustmentType: z.nativeEnum(AdjustmentType),
  adjustmentValue: z.coerce.number(),
  startDate: dateStr.optional(),
  endDate: dateStr.optional(),
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).optional(),
  priority: z.coerce.number().int().min(1).max(100).optional(),
});

categoriesRouter.post(
  '/rate-rules',
  requirePermission(PERMISSIONS.CATEGORY_MANAGE),
  validateRequest({ body: createRuleSchema }),
  async (req, res, next) => {
    try {
      const body = res.locals.validated.body as z.infer<typeof createRuleSchema>;
      const created = await createRateRule(body, req.user!.id);
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  },
);

const toggleRuleSchema = z.object({ isActive: z.boolean() });

categoriesRouter.patch(
  '/rate-rules/:id',
  requirePermission(PERMISSIONS.CATEGORY_MANAGE),
  validateRequest({ params: idParamSchema, body: toggleRuleSchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamSchema>;
      const { isActive } = res.locals.validated.body as z.infer<typeof toggleRuleSchema>;
      const updated = await toggleRateRule(id, isActive, req.user!.id);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);

categoriesRouter.get(
  '/promotions',
  requirePermission(PERMISSIONS.CATEGORY_VIEW),
  async (_req, res, next) => {
    try {
      const rows = await listPromotions();
      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

const createPromotionSchema = z.object({
  code: z.string().trim().min(3).max(32),
  name: z.string().trim().min(2).max(100),
  categoryId: z.string().min(1).nullable().optional(),
  discountType: z.enum([AdjustmentType.PERCENT, AdjustmentType.FIXED]),
  discountValue: z.coerce.number().positive(),
  minNights: z.coerce.number().int().min(1).max(90).default(1),
  validFrom: dateStr,
  validTo: dateStr,
});

categoriesRouter.post(
  '/promotions',
  requirePermission(PERMISSIONS.CATEGORY_MANAGE),
  validateRequest({ body: createPromotionSchema }),
  async (req, res, next) => {
    try {
      const body = res.locals.validated.body as z.infer<typeof createPromotionSchema>;
      const created = await createPromotion(body, req.user!.id);
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  },
);

categoriesRouter.get(
  '/rate-changes',
  requirePermission(PERMISSIONS.CATEGORY_VIEW),
  async (_req, res, next) => {
    try {
      const rows = await listRateChangeHistory();
      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

const rateChangeBodySchema = z.object({
  newBaseRate: z.coerce.number().positive(),
  newWeeklyRate: z.coerce.number().positive().nullable().optional(),
  newMonthlyRate: z.coerce.number().positive().nullable().optional(),
  reason: z.string().trim().min(3).max(300),
  applyImmediately: z.boolean().optional(),
});

categoriesRouter.post(
  '/:id/rate-change',
  requirePermission(PERMISSIONS.CATEGORY_MANAGE),
  validateRequest({ params: idParamSchema, body: rateChangeBodySchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamSchema>;
      const body = res.locals.validated.body as z.infer<typeof rateChangeBodySchema>;
      const canApprove = req.user!.permissions.includes(PERMISSIONS.PRICING_APPROVE);
      const change = await requestRateChange(id, body, req.user!.id, canApprove);
      res.status(201).json({ success: true, data: change });
    } catch (err) {
      next(err);
    }
  },
);

const reviewBodySchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
});

categoriesRouter.patch(
  '/rate-changes/:id/review',
  requirePermission(PERMISSIONS.PRICING_APPROVE),
  validateRequest({ params: idParamSchema, body: reviewBodySchema }),
  async (req, res, next) => {
    try {
      const { id } = res.locals.validated.params as z.infer<typeof idParamSchema>;
      const { decision } = res.locals.validated.body as z.infer<typeof reviewBodySchema>;
      const updated = await reviewRateChange(id, decision, req.user!.id);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);
