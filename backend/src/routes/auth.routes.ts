import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { loginUser } from '../services/auth.service.js';
import { prisma } from '../config/prisma.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

authRouter.post(
  '/login',
  validateRequest({ body: loginSchema }),
  async (req, res, next) => {
    try {
      const { email, password } = res.locals.validated.body as z.infer<typeof loginSchema>;
      const result = await loginUser(email, password, req.ip);
      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.get('/me', authenticate, (req, res) => {
  res.json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

authRouter.post('/logout', authenticate, async (req, res, next) => {
  try {
    if (req.user) {
      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'AUTH_LOGOUT',
          resource: 'User',
          ipAddress: req.ip ?? null,
        },
      });
    }
    res.json({
      success: true,
      message: 'Signed out successfully',
    });
  } catch (err) {
    next(err);
  }
});
