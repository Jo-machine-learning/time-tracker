export interface BreakRule {
  readonly minWorkMinutes: number;
  readonly requiredBreakMinutes: number;
}

export interface BreakSummary {
  readonly grossWorkMinutes: number;
  readonly breakMinutes: number;
  readonly netWorkMinutes: number;
  readonly requiredBreakMinutes: number;
  readonly breakDeficitMinutes: number;
}

const elapsedMinutes = (start: Date, end: Date): number => Math.max(0, Math.floor((end.getTime() - start.getTime()) / 60_000));

export function summarizeWork(clockIn: Date, clockOut: Date, breaks: readonly { startAt: Date; endAt: Date }[], rules: readonly BreakRule[]): BreakSummary {
  const grossWorkMinutes = elapsedMinutes(clockIn, clockOut);
  const breakMinutes = breaks.reduce((total, item) => total + elapsedMinutes(item.startAt, item.endAt), 0);
  const requiredBreakMinutes = rules.filter((rule) => grossWorkMinutes >= rule.minWorkMinutes)
    .reduce((highest, rule) => Math.max(highest, rule.requiredBreakMinutes), 0);
  return { grossWorkMinutes, breakMinutes, netWorkMinutes: Math.max(0, grossWorkMinutes - breakMinutes), requiredBreakMinutes, breakDeficitMinutes: Math.max(0, requiredBreakMinutes - breakMinutes) };
}

export function lateMinutes(clockIn: Date, plannedStart: Date, graceMinutes = 5): number {
  const difference = Math.ceil((clockIn.getTime() - plannedStart.getTime()) / 60_000);
  return difference > graceMinutes ? Math.max(0, difference) : 0;
}

export function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export interface CalendarDate { readonly year: number; readonly month: number; readonly day: number; }

export function calendarDateAt(date: Date, timeZone: string): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (kind: Intl.DateTimeFormatPartTypes): number => Number(parts.find((part) => part.type === kind)?.value ?? 0);
  return { year: value('year'), month: value('month'), day: value('day') };
}

/** Convert a local calendar date at midnight to a UTC instant, including DST offsets. */
export function calendarDateToUtc(date: CalendarDate, timeZone: string): Date {
  const localAsUtc = Date.UTC(date.year, date.month - 1, date.day);
  let guess = localAsUtc;
  for (let i = 0; i < 2; i += 1) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(guess));
    const value = (kind: Intl.DateTimeFormatPartTypes): number => Number(parts.find((part) => part.type === kind)?.value ?? 0);
    const displayedAsUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
    guess = localAsUtc - (displayedAsUtc - guess);
  }
  return new Date(guess);
}

export function parseCalendarDate(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (!match) return null;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const check = new Date(Date.UTC(date.year, date.month - 1, date.day));
  return check.getUTCFullYear() === date.year && check.getUTCMonth() + 1 === date.month && check.getUTCDate() === date.day ? date : null;
}

export function periodStart(date: Date, groupBy: 'day' | 'week' | 'month', timeZone: string): CalendarDate {
  const local = calendarDateAt(date, timeZone);
  if (groupBy === 'month') return { ...local, day: 1 };
  const civilDate = new Date(Date.UTC(local.year, local.month - 1, local.day));
  if (groupBy === 'week') civilDate.setUTCDate(civilDate.getUTCDate() - ((civilDate.getUTCDay() + 6) % 7));
  return { year: civilDate.getUTCFullYear(), month: civilDate.getUTCMonth() + 1, day: civilDate.getUTCDate() };
}

export function formatCalendarDate(date: CalendarDate): string {
  return `${date.year.toString().padStart(4, '0')}-${date.month.toString().padStart(2, '0')}-${date.day.toString().padStart(2, '0')}`;
}

export function zonedStartOfDay(date: Date, timeZone: string): Date {
  return calendarDateToUtc(calendarDateAt(date, timeZone), timeZone);
}

export function cairoWeekStart(date: Date): Date {
  const monday = periodStart(date, 'week', 'Africa/Cairo');
  return new Date(Date.UTC(monday.year, monday.month - 1, monday.day));
}
