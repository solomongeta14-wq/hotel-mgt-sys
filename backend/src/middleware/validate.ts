import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ValidationError } from '../utils/errors.js';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      res.locals.validated = res.locals.validated ?? {};

      if (schemas.params) {
        const result = schemas.params.safeParse(req.params);
        if (!result.success) {
          throw new ValidationError('Invalid route parameters', result.error.flatten());
        }
        res.locals.validated.params = result.data;
      }

      if (schemas.query) {
        const result = schemas.query.safeParse(req.query);
        if (!result.success) {
          throw new ValidationError('Invalid query parameters', result.error.flatten());
        }
        res.locals.validated.query = result.data;
      }

      if (schemas.body) {
        const result = schemas.body.safeParse(req.body);
        if (!result.success) {
          throw new ValidationError('Invalid request body', result.error.flatten());
        }
        res.locals.validated.body = result.data;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
