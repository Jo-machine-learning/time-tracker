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

export function cairoWeekStart(date: Date): Date {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const value = (kind: Intl.DateTimeFormatPartTypes): number => Number(parts.find((part) => part.type === kind)?.value ?? 0);
  const utcDate = new Date(Date.UTC(value('year'), value('month') - 1, value('day')));
  const weekday = utcDate.getUTCDay();
  utcDate.setUTCDate(utcDate.getUTCDate() - ((weekday + 6) % 7));
  return utcDate;
}
