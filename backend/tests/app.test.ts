import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import type { AppConfig } from '../src/config/env.js';
const config: AppConfig = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'public-test-key', SUPABASE_SECRET_KEY: 'server-test-key', APP_TIMEZONE: 'Africa/Cairo', CORS_ORIGINS: 'http://localhost:5173', PORT: 3000, ENABLE_DOCS: false };
const apps: Awaited<ReturnType<typeof buildApp>>[] = [];
afterEach(async () => { await Promise.all(apps.splice(0).map((app) => app.close())); });
describe('HTTP contract', () => {
  it('serves health without Supabase access', async () => { const app = await buildApp(config); apps.push(app); const response = await app.inject({ method: 'GET', url: '/health' }); expect(response.statusCode).toBe(200); expect(response.json()).toMatchObject({ status: 'ok' }); });
  it('returns a standard not found error', async () => { const app = await buildApp(config); apps.push(app); const response = await app.inject({ method: 'GET', url: '/missing' }); expect(response.statusCode).toBe(404); expect(response.json()).toMatchObject({ statusCode: 404, error: 'Not Found' }); });
});
