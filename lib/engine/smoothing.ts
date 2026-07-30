/**
 * Self-funded smoothing.
 *
 * The worker pays themselves a steady daily amount out of their own
 * volatility. Surplus from good days stays in a buffer; the buffer carries the
 * quiet ones. Same total money, no lender, no fee.
 *
 * The salary is deliberately not an aspiration. It's set to what this worker
 * already spends on living in an average day, so the backtest changes *when*
 * money is spent and nothing else — no invisible belt-tightening standing in
 * for the mechanism. The only cap is sustainability: a salary their income
 * can't refill once the bills are paid isn't a salary, it's a countdown, so it
 * gets clamped to what an average day actually clears.
 */

import { SALARY_QUANTILE } from "../constants";
import { quantile } from "./stats";
import type { EarningsModel, HistoryDay, Obligation } from "./types";

export interface SmoothingPlan {
  /** Steady dollars a day for living costs, obligations already carved out. */
  dailySalary: number;
  /** What a typical day's obligations cost, spread flat. */
  dailyObligationLoad: number;
  /** What the worker actually spends on living in an average day. */
  livingSpendPerDay: number;
  /** The ceiling: average daily income minus the flattened bill load. */
  sustainablePerDay: number;
  /** True when the bills alone outrun the income — smoothing can't fix that. */
  underwater: boolean;
}

export function buildSmoothingPlan(
  earnings: EarningsModel,
  obligations: Obligation[],
  history: HistoryDay[],
): SmoothingPlan {
  const monthlyObligations = obligations.reduce((total, o) => total + o.amount, 0);
  const dailyObligationLoad = monthlyObligations / 30;

  const days = Math.max(1, history.length);
  const livingSpendPerDay =
    history.reduce((total, day) => total + day.essentialSpend + day.discretionarySpend, 0) / days;
  const incomePerDay = history.reduce((total, day) => total + day.credited, 0) / days;

  const sustainablePerDay = incomePerDay - dailyObligationLoad;

  // The 25th-percentile day is the floor the buffer is meant to guarantee; the
  // worker's own average living spend is the target. Take whichever the income
  // can actually carry.
  const quietDay = quantile(
    earnings.byWeekday.flatMap((slot) => slot.nets),
    SALARY_QUANTILE,
  );
  const target = Math.max(livingSpendPerDay, Math.min(quietDay, sustainablePerDay));

  return {
    dailySalary: Math.max(0, Math.round(Math.min(target, sustainablePerDay))),
    dailyObligationLoad,
    livingSpendPerDay,
    sustainablePerDay,
    underwater: sustainablePerDay <= 0,
  };
}

export interface SmoothingDay {
  date: string;
  /** What the account really did. */
  actual: number;
  /** What the buffer would have done under the smoothing plan. */
  buffer: number;
}

export interface SmoothingRun {
  series: SmoothingDay[];
  /** Buffer balance on the last day of the run. */
  closingBuffer: number;
  actualNegativeDays: number;
  bufferNegativeDays: number;
}

/**
 * Replays real history day by day with the buffer switched on.
 *
 * Income lands exactly when it really landed and bills clear exactly when they
 * really cleared — those aren't the worker's to move. The single change is
 * living costs: instead of $0 on one day and $180 on the next, the worker
 * draws a flat salary every day and the difference sits in the buffer. Over
 * the window the two paths spend almost the same money; they just spend it on
 * different days, which is the whole idea.
 */
export function runSmoothing(
  history: HistoryDay[],
  dailySalary: number,
  openingBalance: number,
): SmoothingRun {
  const series: SmoothingDay[] = [];

  let buffer = openingBalance;
  let actualNegativeDays = 0;
  let bufferNegativeDays = 0;

  for (const day of history) {
    buffer += day.credited;
    buffer -= day.obligationSpend + dailySalary;

    if (day.balance < 0) actualNegativeDays += 1;
    if (buffer < 0) bufferNegativeDays += 1;

    series.push({ date: day.date, actual: day.balance, buffer });
  }

  return {
    series,
    closingBuffer: buffer,
    actualNegativeDays,
    bufferNegativeDays,
  };
}
