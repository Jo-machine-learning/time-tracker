import { describe, expect, it } from 'vitest';
import { cairoWeekStart, csvCell, lateMinutes, summarizeWork } from '../src/lib/time.js';

describe('time rules', () => {
  it('calculates work and a non-cumulative break tier', () => {
    const start = new Date('2026-01-01T08:00:00Z');
    const summary = summarizeWork(start, new Date(start.getTime() + 370 * 60_000), [{ startAt: new Date(start.getTime() + 100 * 60_000), endAt: new Date(start.getTime() + 110 * 60_000) }], [{ minWorkMinutes: 360, requiredBreakMinutes: 30 }, { minWorkMinutes: 540, requiredBreakMinutes: 45 }]);
    expect(summary.netWorkMinutes).toBe(360);
    expect(summary.breakDeficitMinutes).toBe(20);
  });
  it('applies grace to lateness', () => expect(lateMinutes(new Date('2026-01-01T09:06:00Z'), new Date('2026-01-01T09:00:00Z'))).toBe(6));
  it('escapes spreadsheet formulas', () => expect(csvCell('=1+1')).toBe('"\'=1+1"'));
  it('starts a Cairo week on Monday', () => expect(cairoWeekStart(new Date('2026-12-17T12:00:00Z')).toISOString().slice(0, 10)).toBe('2026-12-14'));
});
