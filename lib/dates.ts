/**
 * Date helpers that work in plain `YYYY-MM-DD` strings.
 *
 * The engine never touches `Date` objects: every date in the seed data is a
 * calendar day in one timezone, and round-tripping those through `Date` is how
 * off-by-one-day bugs get in. Only the calendar UI converts to `Date`.
 */

const MS_PER_DAY = 86_400_000;

/** `YYYY-MM-DD` → UTC-midnight epoch ms. */
export function isoToEpoch(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

/** UTC-midnight epoch ms → `YYYY-MM-DD`. */
export function epochToIso(epoch: number): string {
  return new Date(epoch).toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  return epochToIso(isoToEpoch(iso) + days * MS_PER_DAY);
}

export function daysBetweenIso(from: string, to: string): number {
  return Math.round((isoToEpoch(to) - isoToEpoch(from)) / MS_PER_DAY);
}

/** 0 = Sunday … 6 = Saturday, matching SQLite's `strftime('%w')`. */
export function weekdayOfIso(iso: string): number {
  return new Date(isoToEpoch(iso)).getUTCDay();
}

export function dayOfMonthIso(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** Days in the month containing `iso`. */
export function daysInMonthIso(iso: string): number {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * The next calendar date on or after `from` that falls on `dayOfMonth`.
 *
 * Months shorter than the due day clamp to the last day of that month, which
 * is what billers do with a 31st due date in February.
 */
export function nextDueDate(from: string, dayOfMonth: number): string {
  let year = Number(from.slice(0, 4));
  let month = Number(from.slice(5, 7));

  for (let i = 0; i < 3; i++) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const day = Math.min(dayOfMonth, lastDay);
    const candidate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (candidate >= from) return candidate;
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return from;
}

/** Every date from `start` to `end`, inclusive. */
export function eachIsoDay(start: string, end: string): string[] {
  const days: string[] = [];
  for (let iso = start; iso <= end; iso = addDaysIso(iso, 1)) days.push(iso);
  return days;
}
