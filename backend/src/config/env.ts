import { z } from 'zod';

const envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  APP_TIMEZONE: z.string().default('Africa/Cairo'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  PORT: z.coerce.number().int().positive().default(3000),
  ENABLE_DOCS: z.coerce.boolean().default(false),
});

export type AppConfig = z.infer<typeof envSchema>;
export const loadConfig = (source: NodeJS.ProcessEnv = process.env): AppConfig => envSchema.parse(source);
