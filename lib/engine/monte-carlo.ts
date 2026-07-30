/**
 * The one simulator. Safe to Spend, Day Zero, the balance band, Bill Tetris
 * and the shortfall-day count all read out of this single pass.
 *
 * Each path walks 30 days forward: bootstrap a shift from the weekday's own
 * observed pays (or don't work at all, at the weekday's own rate), credit it
 * same-day or three days later the way this worker actually gets paid,
 * subtract obligations on their due dates, subtract the baseline essential
 * burn. Nothing is fitted; every draw is a day this worker really had.
 */

import { HORIZON_DAYS, MC_PATHS, SETTLEMENT_LAG_DAYS } from "../constants";
import { addDaysIso, dayOfMonthIso, daysInMonthIso, weekdayOfIso } from "../dates";
import { createRandom, hashSeed } from "./random";
import { quantileSorted } from "./stats";
import type { EarningsModel, Obligation, PendingWage } from "./types";

export interface SimulationInput {
  seed: string;
  today: string;
  openingBalance: number;
  earnings: EarningsModel;
  obligations: Obligation[];
  pendingWages: PendingWage[];
  essentialDailySpend: number;
  /** Extra spend already committed today (session-logged cash out). */
  spentToday?: number;
  horizonDays?: number;
  paths?: number;
}

export interface DailyLiability {
  /** Offset from today, 1-based. */
  day: number;
  date: string;
  obligationId: string;
  name: string;
  amount: number;
}

export interface SimulationResult {
  horizonDays: number;
  /** Sorted ascending — the closed-form Safe to Spend reads its p10 directly. */
  minBalances: number[];
  /** Per-day balance quantiles, index 0 = tomorrow. */
  band: { day: number; date: string; low: number; mid: number; high: number }[];
  /** Average number of days in the horizon the worker lands below zero. */
  shortfallDays: number;
  /** Median day index the balance first goes under, or null if most paths hold. */
  firstShortfallDay: number | null;
  liabilities: DailyLiability[];
}

/** Obligation payments that fall inside the horizon, resolved to real dates. */
export function horizonLiabilities(
  today: string,
  obligations: Obligation[],
  horizonDays: number,
): DailyLiability[] {
  const out: DailyLiability[] = [];
  for (let day = 1; day <= horizonDays; day++) {
    const date = addDaysIso(today, day);
    const dayOfMonth = dayOfMonthIso(date);
    const lastDayOfMonth = daysInMonthIso(date);
    for (const obligation of obligations) {
      // A 31st due date in a 30-day month clears on the last day instead.
      const effectiveDay = Math.min(obligation.dueDay, lastDayOfMonth);
      if (effectiveDay !== dayOfMonth) continue;
      out.push({
        day,
        date,
        obligationId: obligation.id,
        name: obligation.name,
        amount: obligation.amount,
      });
    }
  }
  return out;
}

export function simulate(input: SimulationInput): SimulationResult {
  const horizonDays = input.horizonDays ?? HORIZON_DAYS;
  const paths = input.paths ?? MC_PATHS;
  const { earnings, essentialDailySpend } = input;

  const liabilities = horizonLiabilities(input.today, input.obligations, horizonDays);

  // Flatten the calendar into per-day arrays once, outside the path loop.
  const obligationByDay = new Float64Array(horizonDays + 1);
  for (const liability of liabilities) obligationByDay[liability.day] += liability.amount;

  const pendingByDay = new Float64Array(horizonDays + 1 + SETTLEMENT_LAG_DAYS);
  for (const wage of input.pendingWages) {
    const offset = Math.round(
      (Date.parse(`${wage.date}T00:00:00Z`) - Date.parse(`${input.today}T00:00:00Z`)) / 86_400_000,
    );
    if (offset >= 1 && offset <= horizonDays) pendingByDay[offset] += wage.amount;
  }

  const weekdayOfDay = new Uint8Array(horizonDays + 1);
  for (let day = 1; day <= horizonDays; day++) {
    weekdayOfDay[day] = weekdayOfIso(addDaysIso(input.today, day));
  }

  const workRate = earnings.byWeekday.map((slot) =>
    slot.observedDays === 0 ? 0 : slot.workedDays / slot.observedDays,
  );
  const netsByWeekday = earnings.byWeekday.map((slot) => slot.nets);
  // A weekday with no observations at all still needs something to draw from.
  const allNets = earnings.byWeekday.flatMap((slot) => slot.nets);

  const startBalance = input.openingBalance - (input.spentToday ?? 0);
  const random = createRandom(hashSeed(input.seed));

  const minBalances = new Float64Array(paths);
  const balancesByDay: Float64Array[] = Array.from(
    { length: horizonDays },
    () => new Float64Array(paths),
  );
  let shortfallDayTotal = 0;
  const firstShortfallDays: number[] = [];

  // Income earned but not yet settled, indexed by the day it lands.
  const inflight = new Float64Array(horizonDays + SETTLEMENT_LAG_DAYS + 2);

  for (let path = 0; path < paths; path++) {
    inflight.fill(0);
    let balance = startBalance;
    let minBalance = balance;
    let shortfallDays = 0;
    let firstShortfall = -1;

    for (let day = 1; day <= horizonDays; day++) {
      const weekday = weekdayOfDay[day];

      if (random() < workRate[weekday]) {
        const pool = netsByWeekday[weekday].length > 0 ? netsByWeekday[weekday] : allNets;
        if (pool.length > 0) {
          const net = pool[Math.floor(random() * pool.length)];
          // Same-day cash lands now; the rest is money on the way.
          const landsOn =
            random() < earnings.sameDayRate ? day : day + SETTLEMENT_LAG_DAYS;
          inflight[landsOn] += net;
        }
      }

      balance += inflight[day] + pendingByDay[day];
      balance -= obligationByDay[day] + essentialDailySpend;

      balancesByDay[day - 1][path] = balance;
      if (balance < minBalance) minBalance = balance;
      if (balance < 0) {
        shortfallDays += 1;
        if (firstShortfall === -1) firstShortfall = day;
      }
    }

    minBalances[path] = minBalance;
    shortfallDayTotal += shortfallDays;
    if (firstShortfall !== -1) firstShortfallDays.push(firstShortfall);
  }

  const sortedMins = Array.from(minBalances).sort((a, b) => a - b);

  const band = balancesByDay.map((column, index) => {
    const sorted = Array.from(column).sort((a, b) => a - b);
    return {
      day: index + 1,
      date: addDaysIso(input.today, index + 1),
      low: quantileSorted(sorted, 0.1),
      mid: quantileSorted(sorted, 0.5),
      high: quantileSorted(sorted, 0.9),
    };
  });

  // Only claim a run-out date when it's the common case, not a tail event.
  const firstShortfallDay =
    firstShortfallDays.length > paths / 2
      ? Math.round(quantileSorted(firstShortfallDays.toSorted((a, b) => a - b), 0.5))
      : null;

  return {
    horizonDays,
    minBalances: sortedMins,
    band,
    shortfallDays: shortfallDayTotal / paths,
    firstShortfallDay,
    liabilities,
  };
}

/**
 * Shortfall-day count only — the objective Bill Tetris minimises. Skips the
 * quantile work so a 28-day × N-bill search stays cheap enough to run live.
 */
export function countShortfallDays(input: SimulationInput): number {
  const horizonDays = input.horizonDays ?? HORIZON_DAYS;
  const paths = input.paths ?? MC_PATHS;
  const { earnings, essentialDailySpend } = input;

  const obligationByDay = new Float64Array(horizonDays + 1);
  for (const liability of horizonLiabilities(input.today, input.obligations, horizonDays)) {
    obligationByDay[liability.day] += liability.amount;
  }

  const pendingByDay = new Float64Array(horizonDays + 1);
  for (const wage of input.pendingWages) {
    const offset = Math.round(
      (Date.parse(`${wage.date}T00:00:00Z`) - Date.parse(`${input.today}T00:00:00Z`)) / 86_400_000,
    );
    if (offset >= 1 && offset <= horizonDays) pendingByDay[offset] += wage.amount;
  }

  const weekdayOfDay = new Uint8Array(horizonDays + 1);
  for (let day = 1; day <= horizonDays; day++) {
    weekdayOfDay[day] = weekdayOfIso(addDaysIso(input.today, day));
  }

  const workRate = earnings.byWeekday.map((slot) =>
    slot.observedDays === 0 ? 0 : slot.workedDays / slot.observedDays,
  );
  const netsByWeekday = earnings.byWeekday.map((slot) => slot.nets);
  const allNets = earnings.byWeekday.flatMap((slot) => slot.nets);

  const startBalance = input.openingBalance - (input.spentToday ?? 0);
  // Same seed for every candidate: due dates are compared against identical
  // income draws, so a difference in the score is a difference in the plan.
  const random = createRandom(hashSeed(input.seed));
  const inflight = new Float64Array(horizonDays + SETTLEMENT_LAG_DAYS + 2);

  let shortfallDayTotal = 0;

  for (let path = 0; path < paths; path++) {
    inflight.fill(0);
    let balance = startBalance;

    for (let day = 1; day <= horizonDays; day++) {
      const weekday = weekdayOfDay[day];
      if (random() < workRate[weekday]) {
        const pool = netsByWeekday[weekday].length > 0 ? netsByWeekday[weekday] : allNets;
        if (pool.length > 0) {
          const net = pool[Math.floor(random() * pool.length)];
          const landsOn = random() < earnings.sameDayRate ? day : day + SETTLEMENT_LAG_DAYS;
          inflight[landsOn] += net;
        }
      }
      balance += inflight[day] + pendingByDay[day];
      balance -= obligationByDay[day] + essentialDailySpend;
      if (balance < 0) shortfallDayTotal += 1;
    }
  }

  return shortfallDayTotal / paths;
}
