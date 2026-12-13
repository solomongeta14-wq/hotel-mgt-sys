import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://postgres:postgres@localhost:5432/hotel_mgt?schema=public'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_SECRET: z
    .string()
    .min(16)
    .default('dev-hotel-mgt-secret-change-in-production-32chars'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  HOTEL_NAME: z.string().default('Grand Horizon Hotel'),
  DEFAULT_CURRENCY: z.string().default('ETB'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

if (parsed.data.NODE_ENV === 'production' && parsed.data.JWT_SECRET.startsWith('dev-')) {
  throw new Error('JWT_SECRET must be explicitly set in production');
}

export const env = parsed.data;
