/**
 * Every user-visible number passes through here.
 *
 * The engine is statistical; the interface is not allowed to be. There is
 * deliberately no percentage, percentile, or probability formatter in this
 * file — if a surface needs one, the surface is wrong, not this module.
 */

import { isoToEpoch } from "./dates";

const WHOLE_DOLLARS = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 0,
});

const EXACT_DOLLARS = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `$1,748` — the default for anything a worker reads at a glance. */
export function money(amount: number): string {
  return WHOLE_DOLLARS.format(Math.round(amount));
}

/** `$6.37` — only where the cents carry meaning, like advance fees. */
export function moneyExact(amount: number): string {
  return EXACT_DOLLARS.format(amount);
}

/** `$23.40/hr` — the Worth it unit. */
export function moneyPerHour(amount: number): string {
  return `${EXACT_DOLLARS.format(amount)}/hr`;
}

/** `12 shifts` / `1 shift`. */
export function shifts(count: number): string {
  return `${count} ${count === 1 ? "shift" : "shifts"}`;
}

/**
 * Fractional shift cost for wants and free cash — never a percentage.
 * Buckets small amounts into countable phrases a worker can feel.
 */
export function ofAShift(count: number): string {
  if (count <= 0) return "nothing";
  if (count < 0.15) return "less than a fifth of a shift";
  if (count < 0.3) return "about a quarter of a shift";
  if (count < 0.4) return "about a third of a shift";
  if (count < 0.6) return "about half a shift";
  if (count < 0.85) return "about three-quarters of a shift";
  if (count < 1.15) return "about 1 shift";
  const tenths = Math.round(count * 10) / 10;
  if (Number.isInteger(tenths)) return shifts(tenths);
  return `about ${tenths} shifts`;
}

/** `3 days` / `1 day`. */
export function days(count: number): string {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

const ORDINAL_RULES = new Intl.PluralRules("en-CA", { type: "ordinal" });
const ORDINAL_SUFFIX: Record<string, string> = {
  one: "st",
  two: "nd",
  few: "rd",
  other: "th",
};

/** `12th`, `1st`, `23rd`. */
export function ordinal(n: number): string {
  return `${n}${ORDINAL_SUFFIX[ORDINAL_RULES.select(n)] ?? "th"}`;
}

const WEEKDAY_LONG = new Intl.DateTimeFormat("en-CA", {
  weekday: "long",
  timeZone: "UTC",
});

const WEEKDAY_SHORT = new Intl.DateTimeFormat("en-CA", {
  weekday: "short",
  timeZone: "UTC",
});

const MONTH_DAY = new Intl.DateTimeFormat("en-CA", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** `Tuesday the 12th` — the Day Zero phrasing. A date you can count to. */
export function weekdayAndOrdinal(iso: string): string {
  const date = new Date(isoToEpoch(iso));
  return `${WEEKDAY_LONG.format(date)} the ${ordinal(date.getUTCDate())}`;
}

/** `Thu 12th` — compact rows like Money on the way. */
export function shortDayAndOrdinal(iso: string): string {
  const date = new Date(isoToEpoch(iso));
  return `${WEEKDAY_SHORT.format(date)} ${ordinal(date.getUTCDate())}`;
}

/** `Jun 26` — chart axes. */
export function monthDay(iso: string): string {
  return MONTH_DAY.format(new Date(isoToEpoch(iso)));
}

export const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const WEEKDAY_LABELS_SHORT = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

const PAY_METHOD_LABELS: Record<string, string> = {
  cash: "cash",
  direct_deposit: "direct deposit",
  etransfer: "e-transfer",
  payroll_card: "payroll card",
};

export function payMethodLabel(method: string): string {
  return PAY_METHOD_LABELS[method] ?? method.replace(/_/g, " ");
}
