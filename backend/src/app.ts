import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { z, ZodError } from 'zod';
import type { AppConfig } from './config/env.js';
import { AppError } from './lib/errors.js';
import { calendarDateToUtc, formatCalendarDate, parseCalendarDate, periodStart, zonedStartOfDay } from './lib/time.js';

interface Principal { readonly id: string; readonly email: string; readonly role: string; readonly profile: Record<string, unknown>; }
declare module 'fastify' { interface FastifyRequest { principal: Principal | null; } interface FastifyInstance { supabase: SupabaseClient; authenticate: (request: FastifyRequest) => Promise<void>; requireStaff: (request: FastifyRequest) => Promise<void>; } }
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) }).strict();
const shiftSchema = z.object({ user_id: z.string().uuid(), planned_start: z.string().datetime(), planned_end: z.string().datetime(), location: z.string().trim().min(1).max(120) }).strict();
const correctionSchema = z.object({ clock_in: z.string().datetime().optional(), clock_out: z.string().datetime().optional(), note: z.string().trim().min(3).max(500) }).strict();
const idSchema = z.object({ id: z.string().uuid() }).strict();
const requestSchema = z.object({ page: z.coerce.number().int().positive().default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20), from: z.string().datetime().optional(), to: z.string().datetime().optional(), status: z.enum(['pending','approved','corrected']).optional(), userId: z.string().uuid().optional() }).passthrough();
const reportDateSchema = z.string().refine((value) => Boolean(parseCalendarDate(value)) || z.string().datetime().safeParse(value).success, 'Expected a date (YYYY-MM-DD) or ISO timestamp');
const reportQuerySchema = z.object({ from: reportDateSchema, to: reportDateSchema, userId: z.string().uuid().optional(), groupBy: z.enum(['day','week','month']).default('day') }).strict();
const reportBoundary = (value: string, timeZone: string, endExclusive: boolean): Date => {
  const calendarDate = parseCalendarDate(value);
  if (!calendarDate) return new Date(value);
  const civilDate = new Date(Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day + Number(endExclusive)));
  return calendarDateToUtc({ year: civilDate.getUTCFullYear(), month: civilDate.getUTCMonth() + 1, day: civilDate.getUTCDate() }, timeZone);
};
type LooseRecord = Record<string, unknown>;
const unwrap = <T>(result: { data: T; error: { message: string; code?: string } | null }): T => {
  if (result.error) {
    const code = result.error.code;
    if (code === '23505') throw new AppError(409, 'A conflicting record already exists');
    if (code === '23P01') throw new AppError(409, 'This shift overlaps with an existing planned shift');
    if (code === '23503') throw new AppError(400, 'Referenced record was not found');
    if (code === '23514') throw new AppError(400, 'Input violates data constraints (e.g. shift length or time range)');
    if (code === '42501') throw new AppError(403, 'You do not have permission to perform this action');
    throw new AppError(400, 'Request could not be completed. Please check your input.');
  }
  return result.data;
};
const profileFor = (user: User, row: LooseRecord | null): LooseRecord => ({ id: user.id, email: user.email, name: row?.['name'] ?? user.user_metadata['name'] ?? '', role: row?.['role'] ?? user.app_metadata['role'] ?? 'employee', weekly_target_hours: row?.['weekly_target_hours'] ?? 40, avatar_url: row?.['avatar_url'] ?? null });

export async function buildApp(config: AppConfig): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: 'info', redact: ['req.headers.authorization', 'req.body.password', 'req.body.refresh_token'] }, bodyLimit: 1_048_576 });
  const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  // Keep user auth sessions on a publishable-key client. A sign-in on the privileged
  // client changes its Authorization header to the user's JWT and makes subsequent
  // database requests obey that user's RLS policies in a warm serverless instance.
  const authClient = createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  app.decorate('supabase', supabase);
  app.decorateRequest('principal', null);
  await app.register(helmet);
  // Explicitly allow the methods used by the dashboard. Browsers send an
  // OPTIONS preflight before authenticated PATCH/POST/DELETE requests.
  await app.register(cors, {
    origin: config.CORS_ORIGINS.split(',').map((item) => item.trim()),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
    optionsSuccessStatus: 204,
  });
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });
  app.decorate('authenticate', async (request: FastifyRequest) => {
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) throw new AppError(401, 'Authentication required');
    const { data, error } = await supabase.auth.getUser(authorization.slice(7));
    if (error || !data.user) throw new AppError(401, 'Invalid or expired session');
    const authenticatedUser = data.user;
    const profile = unwrap(await supabase.from('profiles').select('*').eq('id', authenticatedUser.id).maybeSingle()) as LooseRecord | null;
    if (!profile || profile['is_active'] === false) throw new AppError(403, 'Account disabled');
    request.principal = { id: authenticatedUser.id, email: authenticatedUser.email ?? '', role: String(profile['role'] ?? 'employee'), profile };
  });
  app.decorate('requireStaff', async (request: FastifyRequest) => {
    await app.authenticate(request);
    if (request.principal?.role !== 'admin' && request.principal?.role !== 'manager') throw new AppError(403, 'Staff access required');
  });
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) return reply.code(400).send({ statusCode: 400, error: 'Bad Request', message: error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ') });
    if (error instanceof AppError) return reply.code(error.statusCode).send({ statusCode: error.statusCode, error: error.statusCode === 401 ? 'Unauthorized' : error.statusCode === 403 ? 'Forbidden' : error.statusCode === 404 ? 'Not Found' : error.statusCode === 409 ? 'Conflict' : 'Bad Request', message: error.message });
    requestLogger.error({ err: error }, 'Unhandled request error');
    return reply.code(500).send({ statusCode: 500, error: 'Internal Server Error', message: 'An unexpected error occurred' });
  });
  const requestLogger = app.log;
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Route not found' }));
  if (config.ENABLE_DOCS) { await app.register(swagger, { openapi: { info: { title: 'Clock In API', version: '1.0.0' } } }); await app.register(swaggerUi, { routePrefix: '/docs' }); }
  app.get('/health', async () => ({ status: 'ok', time: new Date().toISOString() }));
  app.post('/auth/register', async () => {
    throw new AppError(403, 'Public sign-up is disabled. Ask an administrator to create your employee account.');
  });
  app.post('/auth/login', { config: { rateLimit: { max: 10 } } }, async (request) => {
    const body = loginSchema.parse(request.body);
    const { data, error } = await authClient.auth.signInWithPassword(body);
    if (error || !data.user || !data.session) throw new AppError(401, 'Invalid email or password');
    const row = unwrap(await supabase.from('profiles').select('*').eq('id', data.user.id).single()) as LooseRecord;
    if (row['is_active'] === false) throw new AppError(401, 'Invalid email or password');
    return { ...data.session, user: profileFor(data.user, row) };
  });
  app.post('/auth/refresh', async (request) => {
    const body = z.object({ refresh_token: z.string().min(1) }).strict().parse(request.body);
    const { data, error } = await authClient.auth.refreshSession({ refresh_token: body.refresh_token });
    if (error || !data.session) throw new AppError(401, 'Invalid or expired session');
    return data.session;
  });
  app.post('/auth/forgot-password', { config: { rateLimit: { max: 10 } } }, async (request) => {
    const body = z.object({ email: z.string().email() }).strict().parse(request.body);
    await authClient.auth.resetPasswordForEmail(body.email);
    return { message: 'If the email exists, a reset link has been sent' };
  });
  app.get('/auth/me', { preHandler: app.authenticate }, async (request) => request.principal?.profile);
  app.get('/profiles', { preHandler: app.requireStaff }, async (request) => {
    const query = z.object({ search: z.string().optional(), includeInactive: z.string().optional() }).passthrough().parse(request.query);
    let builder = supabase.from('profiles').select('id,name,email,role,weekly_target_hours,avatar_url,is_active,created_at').order('name');
    if (query.search) builder = builder.ilike('name', `%${query.search}%`);
    return unwrap(await builder);
  });
  app.post('/profiles', { preHandler: app.requireStaff }, async (request, reply) => {
    if (request.principal?.role !== 'admin') throw new AppError(403, 'Admin access required to create employees');
    const body = z.object({ name: z.string().trim().min(2).max(100), email: z.string().email(), password: z.string().min(8).max(72).regex(/[A-Za-z]/u).regex(/[0-9]/u), role: z.enum(['employee', 'manager', 'admin']).default('employee'), weekly_target_hours: z.number().min(0).max(168).default(40), is_active: z.boolean().default(true) }).strict().parse(request.body);
    const creation = await supabase.auth.admin.createUser({ email: body.email, password: body.password, email_confirm: true, user_metadata: { name: body.name } });
    if (creation.error || !creation.data.user) throw new AppError(409, 'Could not create account. Email may already be in use.');
    const created = creation.data.user;
    const updated = unwrap(await supabase.from('profiles').update({ name: body.name, email: body.email, role: body.role, weekly_target_hours: body.weekly_target_hours, is_active: body.is_active }).eq('id', created.id).select('id,name,email,role,weekly_target_hours,avatar_url,is_active,created_at').single());
    return reply.code(201).send(updated);
  });
  app.patch('/profiles/:id', { preHandler: app.requireStaff }, async (request) => {
    if (request.principal?.role !== 'admin') throw new AppError(403, 'Admin access required to update employees');
    const params = idSchema.parse(request.params);
    const body = z.object({ name: z.string().trim().min(2).max(100).optional(), email: z.string().email().optional(), role: z.enum(['employee', 'manager', 'admin']).optional(), weekly_target_hours: z.number().min(0).max(168).optional(), is_active: z.boolean().optional() }).strict().parse(request.body);
    if (params.id === request.principal?.id && (body.is_active === false || (body.role && body.role !== 'admin'))) {
      throw new AppError(400, 'You cannot deactivate or demote your own admin account');
    }
    if (body.email) {
      const authUpdate = await supabase.auth.admin.updateUserById(params.id, { email: body.email, email_confirm: true });
      if (authUpdate.error) throw new AppError(409, 'Could not update email. It may already be in use.');
    }
    return unwrap(await supabase.from('profiles').update(body).eq('id', params.id).select('id,name,email,role,weekly_target_hours,avatar_url,is_active,created_at').single());
  });
  app.post('/profiles/:id/reset-password', { preHandler: app.requireStaff }, async (request) => {
    if (request.principal?.role !== 'admin') throw new AppError(403, 'Admin access required to reset passwords');
    const params = idSchema.parse(request.params);
    const body = z.object({ password: z.string().min(8).max(72).regex(/[A-Za-z]/u).regex(/[0-9]/u) }).strict().parse(request.body);
    const authUpdate = await supabase.auth.admin.updateUserById(params.id, { password: body.password });
    if (authUpdate.error) throw new AppError(400, 'Could not reset password');
    return { message: 'Password updated successfully' };
  });
  app.delete('/profiles/:id', { preHandler: app.requireStaff }, async (request) => {
    if (request.principal?.role !== 'admin') throw new AppError(403, 'Admin access required to delete employees');
    const params = idSchema.parse(request.params);
    if (params.id === request.principal?.id) throw new AppError(400, 'You cannot delete your own account');
    const [entriesRes, shiftsRes] = await Promise.all([
      supabase.from('time_entries').select('id', { count: 'exact', head: true }).eq('user_id', params.id),
      supabase.from('shifts').select('id', { count: 'exact', head: true }).eq('user_id', params.id),
    ]);
    if (entriesRes.error || shiftsRes.error) throw new AppError(500, 'Could not verify employee history before deletion');
    if ((entriesRes.count ?? 0) > 0 || (shiftsRes.count ?? 0) > 0) {
      throw new AppError(409, 'This employee has attendance or shift history. Deactivate the account to preserve all records.');
    }
    const deleted = await supabase.auth.admin.deleteUser(params.id);
    if (deleted.error) {
      if (deleted.error.code === '23503') throw new AppError(409, 'Employee records prevent permanent deletion. Deactivate the account to preserve all records.');
      throw new AppError(400, 'Could not delete employee account');
    }
    return { message: 'Employee deleted' };
  });
  app.patch('/profiles/me', { preHandler: app.authenticate }, async (request) => {
    const body = z.object({ name: z.string().trim().min(2).max(100).optional(), expo_push_token: z.string().max(500).nullable().optional() }).strict().parse(request.body);
    return unwrap(await supabase.from('profiles').update(body).eq('id', request.principal?.id).select().single());
  });
  app.get('/break-rules', { preHandler: app.authenticate }, async () => unwrap(await supabase.from('break_rules').select('*').eq('is_active', true).order('min_work_minutes')));
  app.put('/break-rules', { preHandler: app.requireStaff }, async (request) => {
    const body = z.array(z.object({ min_work_minutes: z.number().int().positive(), required_break_minutes: z.number().int().positive() }).strict());
    const rules = body.parse(request.body);
    unwrap(await supabase.from('break_rules').update({ is_active: false }).eq('is_active', true));
    return unwrap(await supabase.from('break_rules').insert(rules).select());
  });
  app.get('/shifts/my', { preHandler: app.authenticate }, async (request) => {
    const query = z.object({ from: z.string().datetime().optional(), to: z.string().datetime().optional() }).passthrough().parse(request.query);
    let builder = supabase.from('shifts').select('*').eq('user_id', request.principal?.id).eq('status', 'planned').order('planned_start');
    if (query.from) builder = builder.gte('planned_start', query.from);
    if (query.to) builder = builder.lte('planned_start', query.to);
    return unwrap(await builder);
  });
  app.get('/shifts', { preHandler: app.requireStaff }, async (request) => {
    const query = z.object({ userId: z.string().uuid().optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional() }).passthrough().parse(request.query);
    let builder = supabase.from('shifts').select('*, employee:profiles!shifts_user_id_fkey(id,name)').order('planned_start');
    if (query.userId) builder = builder.eq('user_id', query.userId);
    if (query.from) builder = builder.gte('planned_start', query.from);
    if (query.to) builder = builder.lte('planned_start', query.to);
    return unwrap(await builder);
  });
  app.post('/shifts', { preHandler: app.requireStaff }, async (request, reply) => {
    const body = shiftSchema.parse(request.body);
    const diffMs = new Date(body.planned_end).getTime() - new Date(body.planned_start).getTime();
    if (diffMs <= 0) throw new AppError(400, 'Shift end time must be after start time');
    if (diffMs > 16 * 3_600_000) throw new AppError(400, 'Shifts cannot exceed 16 hours');
    return reply.code(201).send(unwrap(await supabase.from('shifts').insert({ ...body, created_by: request.principal?.id }).select().single()));
  });
  app.patch('/shifts/:id', { preHandler: app.requireStaff }, async (request) => {
    const params = idSchema.parse(request.params);
    const body = z.object({ planned_start: z.string().datetime().optional(), planned_end: z.string().datetime().optional(), location: z.string().trim().min(1).max(120).optional(), status: z.literal('cancelled').optional() }).strict().parse(request.body);
    return unwrap(await supabase.from('shifts').update(body).eq('id', params.id).select().single());
  });
  app.get('/time-entries/current', { preHandler: app.authenticate }, async (request) => {
    const entry = unwrap(await supabase.from('time_entries').select('*, breaks(*)').eq('user_id', request.principal?.id).is('clock_out', null).maybeSingle());
    const dayStart = zonedStartOfDay(new Date(), config.APP_TIMEZONE);
    const shift = unwrap(await supabase.from('shifts').select('*').eq('user_id', request.principal?.id).eq('status', 'planned').gte('planned_start', dayStart.toISOString()).order('planned_start').limit(1).maybeSingle());
    return { entry, shift, serverTime: new Date().toISOString(), breakRulesProgress: await supabase.from('break_rules').select('*').eq('is_active', true) };
  });
  app.post('/time-entries/clock-in', { preHandler: app.authenticate }, async (request, reply) => {
    z.object({ shift_id: z.string().uuid().optional() }).strict().parse(request.body ?? {});
    const now = new Date();
    const shift = unwrap(await supabase.from('shifts').select('*').eq('user_id', request.principal?.id).eq('status', 'planned').lte('planned_start', new Date(now.getTime() + 2 * 3_600_000).toISOString()).gte('planned_end', now.toISOString()).maybeSingle());
    const graceLate = shift && now.getTime() > new Date(String(shift['planned_start'])).getTime() + 5 * 60_000;
    const minsLate = shift && graceLate ? Math.ceil((now.getTime() - new Date(String(shift['planned_start'])).getTime()) / 60_000) : 0;
    const inserted = unwrap(await supabase.from('time_entries').insert({ user_id: request.principal?.id, shift_id: shift?.['id'] ?? null, clock_in: now.toISOString(), is_late: Boolean(graceLate), late_minutes: minsLate }).select().single());
    return reply.code(201).send({ ...inserted, shift, serverTime: now.toISOString() });
  });
  app.post('/time-entries/clock-out', { preHandler: app.authenticate }, async (request) => {
    const entry = unwrap(await supabase.from('time_entries').select('*').eq('user_id', request.principal?.id).is('clock_out', null).single());
    const now = new Date();
    const openBreak = unwrap(await supabase.from('breaks').select('*').eq('time_entry_id', entry['id']).is('end_at', null).maybeSingle());
    if (openBreak) unwrap(await supabase.from('breaks').update({ end_at: now.toISOString(), auto_closed: true }).eq('id', openBreak['id']));
    const updated = unwrap(await supabase.from('time_entries').update({ clock_out: now.toISOString() }).eq('id', entry['id']).select('*, breaks(*)').single());
    const breaks = Array.isArray(updated['breaks']) ? updated['breaks'] as { start_at: string; end_at: string }[] : [];
    const summary = (await import('./lib/time.js')).summarizeWork(new Date(String(updated['clock_in'])), now, breaks.map((item) => ({ startAt: new Date(item.start_at), endAt: new Date(item.end_at ?? now.toISOString()) })), []);
    const rules = unwrap(await supabase.from('break_rules').select('*').eq('is_active', true)) as { min_work_minutes: number; required_break_minutes: number }[];
    const finalSummary = (await import('./lib/time.js')).summarizeWork(new Date(String(updated['clock_in'])), now, breaks.map((item) => ({ startAt: new Date(item.start_at), endAt: new Date(item.end_at ?? now.toISOString()) })), rules.map((item) => ({ minWorkMinutes: item.min_work_minutes, requiredBreakMinutes: item.required_break_minutes })));
    void summary;
    return { entry: updated, breaks, ...finalSummary, warnings: finalSummary.breakDeficitMinutes > 0 ? ['BREAK_RULE_VIOLATED'] : [] };
  });
  app.post('/time-entries/:id/breaks', { preHandler: app.authenticate }, async (request, reply) => {
    const params = idSchema.parse(request.params);
    const entry = unwrap(await supabase.from('time_entries').select('id').eq('id', params.id).eq('user_id', request.principal?.id).is('clock_out', null).single());
    if (!entry) throw new AppError(404, 'Time entry not found');
    return reply.code(201).send(unwrap(await supabase.from('breaks').insert({ time_entry_id: entry['id'] }).select().single()));
  });
  app.patch('/breaks/:id/end', { preHandler: app.authenticate }, async (request) => {
    const params = idSchema.parse(request.params);
    const owned = unwrap(await supabase.from('breaks').select('id,time_entry:time_entries!inner(user_id)').eq('id', params.id).eq('time_entry.user_id', request.principal?.id).is('end_at', null).single());
    if (!owned) throw new AppError(404, 'Break not found');
    return unwrap(await supabase.from('breaks').update({ end_at: new Date().toISOString() }).eq('id', owned['id']).select().single());
  });
  const listEntries = async (request: FastifyRequest, staff: boolean) => {
    const query = requestSchema.parse(request.query);
    let builder = supabase.from('time_entries').select('*, breaks(*), shift:shifts(*), employee:profiles!time_entries_user_id_fkey(id,name,email)', { count: 'exact' }).order('clock_in', { ascending: false }).range((query.page - 1) * query.pageSize, query.page * query.pageSize - 1);
    if (!staff) builder = builder.eq('user_id', request.principal?.id);
    else if (query.userId) builder = builder.eq('user_id', query.userId);
    if (query.from) builder = builder.gte('clock_in', query.from);
    if (query.to) builder = builder.lte('clock_in', query.to);
    if (query.status) builder = builder.eq('status', query.status);
    const result = await builder;
    const rows = unwrap(result) as LooseRecord[];
    return { data: rows, page: query.page, pageSize: query.pageSize, total: result.count ?? rows.length };
  };
  app.get('/time-entries/my', { preHandler: app.authenticate }, async (request) => listEntries(request, false));
  app.get('/time-entries', { preHandler: app.requireStaff }, async (request) => listEntries(request, true));
  app.patch('/time-entries/:id', { preHandler: app.requireStaff }, async (request) => {
    const params = idSchema.parse(request.params); const body = correctionSchema.parse(request.body);
    const current = unwrap(await supabase.from('time_entries').select('*').eq('id', params.id).single()) as LooseRecord;
    const patch: LooseRecord = { status: 'corrected', corrected_by: request.principal?.id, corrected_at: new Date().toISOString(), correction_note: body.note };
    if (body.clock_in) patch['clock_in'] = body.clock_in;
    if (body.clock_out) patch['clock_out'] = body.clock_out;
    if (!patch['clock_in']) patch['clock_in'] = current['clock_in'];
    if (!patch['clock_out']) patch['clock_out'] = current['clock_out'];
    if (patch['clock_out'] && new Date(String(patch['clock_out'])) <= new Date(String(patch['clock_in']))) throw new AppError(400, 'Clock out must be after clock in');
    return unwrap(await supabase.from('time_entries').update(patch).eq('id', params.id).select().single());
  });
  app.patch('/time-entries/:id/approve', { preHandler: app.requireStaff }, async (request) => {
    const params = idSchema.parse(request.params);
    const entry = unwrap(await supabase.from('time_entries').select('clock_out,status').eq('id', params.id).single()) as LooseRecord;
    if (!entry['clock_out']) throw new AppError(409, 'Open entries cannot be approved');
    if (entry['status'] === 'approved') return entry;
    return unwrap(await supabase.from('time_entries').update({ status: 'approved', approved_by: request.principal?.id, approved_at: new Date().toISOString() }).eq('id', params.id).select().single());
  });
  app.get('/reports/summary', { preHandler: app.requireStaff }, async (request) => {
    const query = reportQuerySchema.parse(request.query);
    const fromBoundary = reportBoundary(query.from, config.APP_TIMEZONE, false);
    const toBoundary = reportBoundary(query.to, config.APP_TIMEZONE, parseCalendarDate(query.to) !== null);
    if (fromBoundary >= toBoundary) throw new AppError(400, 'Report start must be before the end');
    let builder = supabase.from('time_entries').select('*, breaks(*), employee:profiles!time_entries_user_id_fkey(id,name)').not('clock_out', 'is', null).gte('clock_in', fromBoundary.toISOString());
    builder = parseCalendarDate(query.to) ? builder.lt('clock_in', toBoundary.toISOString()) : builder.lte('clock_in', toBoundary.toISOString());
    if (query.userId) builder = builder.eq('user_id', query.userId);
    const rows = unwrap(await builder) as LooseRecord[];
    const records = rows.map((row) => {
      const breaks = Array.isArray(row['breaks']) ? row['breaks'] as LooseRecord[] : [];
      const start = new Date(String(row['clock_in'])); const end = new Date(String(row['clock_out']));
      const breakMinutes = breaks.reduce((sum, item) => sum + Math.max(0, (new Date(String(item['end_at'] ?? end)).getTime() - new Date(String(item['start_at'])).getTime()) / 60_000), 0);
      const workMinutes = Math.max(0, (end.getTime() - start.getTime()) / 60_000 - breakMinutes);
      const employee = row['employee'] as LooseRecord | null;
      return { row, start, workMinutes, breakMinutes, late: row['is_late'] === true, userId: String(row['user_id']), name: String(employee?.['name'] ?? 'Unknown employee'), day: formatCalendarDate(periodStart(start, 'day', config.APP_TIMEZONE)), period: formatCalendarDate(periodStart(start, query.groupBy, config.APP_TIMEZONE)) };
    });
    const dailyEmployeeMinutes = new Map<string, number>();
    for (const item of records) {
      const key = `${item.userId}:${item.day}`;
      dailyEmployeeMinutes.set(key, (dailyEmployeeMinutes.get(key) ?? 0) + item.workMinutes);
    }
    const overtimeFor = (item: (typeof records)[number]): number => {
      const key = `${item.userId}:${item.day}`;
      const dailyMinutes = dailyEmployeeMinutes.get(key) ?? 0;
      return dailyMinutes > 0 ? Math.max(0, dailyMinutes - 480) * item.workMinutes / dailyMinutes : 0;
    };

    const summarize = (items: typeof records) => ({
      workMinutes: items.reduce((sum, item) => sum + item.workMinutes, 0),
      breakMinutes: items.reduce((sum, item) => sum + item.breakMinutes, 0),
      overtimeMinutes: items.reduce((sum, item) => sum + overtimeFor(item), 0),
      lateCount: items.filter((item) => item.late).length,
      entries: items.length,
    });
    const totals = summarize(records);
    const rowsByPeriod = new Map<string, typeof records>();
    for (const item of records) rowsByPeriod.set(item.period, [...(rowsByPeriod.get(item.period) ?? []), item]);
    const grouped = [...rowsByPeriod.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([period, items]) => ({ period, ...summarize(items) }));
    const recordsByEmployee = new Map<string, typeof records>();
    for (const item of records) recordsByEmployee.set(item.userId, [...(recordsByEmployee.get(item.userId) ?? []), item]);
    const byEmployee = [...recordsByEmployee.entries()].map(([userId, items]) => ({ userId, name: items[0]?.name ?? 'Unknown employee', ...summarize(items) })).sort((a, b) => a.name.localeCompare(b.name));
    return { range: { from: query.from, to: query.to, groupBy: query.groupBy }, totals, rows: grouped, byEmployee };
  });
  app.get('/reports/export', { preHandler: app.requireStaff }, async (request, reply) => {
    const query = reportQuerySchema.parse(request.query);
    const params = new URLSearchParams({ from: query.from, to: query.to, groupBy: query.groupBy }); if (query.userId) params.set('userId', query.userId);
    const report = await app.inject({ method: 'GET', url: `/reports/summary?${params.toString()}`, headers: { authorization: request.headers.authorization ?? '' } });
    const data = report.json<{ rows: LooseRecord[]; byEmployee: LooseRecord[] }>();
    const header = ['Period','Employee','Work minutes','Break minutes','Overtime minutes','Late arrivals','Entries'];
    const lines: (string | number)[][] = [header,
      ...data.rows.map((row) => [String(row['period']), '', Number(row['workMinutes']), Number(row['breakMinutes']), Number(row['overtimeMinutes']), Number(row['lateCount']), Number(row['entries'])]),
      [],
      ['Employee totals', ...header.slice(1)],
      ...data.byEmployee.map((row) => ['Selected range', String(row['name']), Number(row['workMinutes']), Number(row['breakMinutes']), Number(row['overtimeMinutes']), Number(row['lateCount']), Number(row['entries'])]),
    ];
    const csv = `\uFEFF${lines.map((line) => line.map((value) => (awaitImportCsvCell)(String(value))).join(',')).join('\r\n')}`;
    return reply.type('text/csv; charset=utf-8').header('content-disposition', `attachment; filename="report-${query.from.slice(0,10)}_${query.to.slice(0,10)}.csv"`).send(csv);
  });
  app.get('/reports/dashboard', { preHandler: app.requireStaff }, async () => {
    const now = new Date();
    const dayStart = zonedStartOfDay(now, config.APP_TIMEZONE);
    const weekStart = calendarDateToUtc(periodStart(now, 'week', config.APP_TIMEZONE), config.APP_TIMEZONE);
    const [openResult, lateResult, entriesResult] = await Promise.all([
      supabase.from('time_entries').select('id', { count: 'exact', head: true }).is('clock_out', null),
      supabase.from('time_entries').select('id', { count: 'exact', head: true }).gte('clock_in', dayStart.toISOString()).eq('is_late', true),
      supabase.from('time_entries').select('user_id,clock_in,clock_out,breaks(*)').gte('clock_in', weekStart.toISOString()).not('clock_out', 'is', null),
    ]);
    if (openResult.error || lateResult.error || entriesResult.error) throw new AppError(500, 'Could not load dashboard totals');
    const weeklyProfiles = unwrap(await supabase.from('profiles').select('id,weekly_target_hours')) as { id: string; weekly_target_hours: number }[];
    const byUser = new Map<string, number>();
    for (const item of entriesResult.data ?? []) {
      const breaks = Array.isArray(item.breaks) ? item.breaks as { start_at: string; end_at: string | null }[] : [];
      const breakMs = breaks.reduce((sum, part) => sum + Math.max(0, new Date(part.end_at ?? now.toISOString()).getTime() - new Date(part.start_at).getTime()), 0);
      const net = Math.max(0, new Date(item.clock_out as string).getTime() - new Date(item.clock_in).getTime() - breakMs) / 60_000;
      byUser.set(item.user_id, (byUser.get(item.user_id) ?? 0) + net);
    }
    const minutes = [...byUser.values()].reduce((sum, value) => sum + value, 0);
    const overtime = weeklyProfiles.reduce((sum, person) => sum + Math.max(0, (byUser.get(person.id) ?? 0) - person.weekly_target_hours * 60), 0);
    return { clockedInNow: openResult.count ?? 0, hoursThisWeek: Math.round(minutes / 60 * 10) / 10, overtimeThisWeek: Math.round(overtime / 60 * 10) / 10, lateToday: lateResult.count ?? 0 };
  });
  app.get('/reports/live', { preHandler: app.requireStaff }, async () => {
    const open = unwrap(await supabase.from('time_entries').select('*, employee:profiles!time_entries_user_id_fkey(id,name,avatar_url), breaks(*)').is('clock_out', null)) as LooseRecord[];
    return open.map((row) => ({ userId: row['user_id'], name: (row['employee'] as LooseRecord | null)?.['name'] ?? '', avatar: (row['employee'] as LooseRecord | null)?.['avatar_url'] ?? null, since: row['clock_in'], onBreak: Array.isArray(row['breaks']) && (row['breaks'] as LooseRecord[]).some((item) => item['end_at'] === null), location: null }));
  });
  return app;
}
const awaitImportCsvCell = (value: string): string => {
  const safe = /^[=+\-@\t\r]/u.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}







