/**
 * Safe to Spend, in closed form.
 *
 * Spending X today shifts every simulated path down by exactly X, so the
 * largest X that keeps the worst-case minimum balance at zero is just the
 * risk quantile of the simulated minimum balance. One pass, no binary search.
 *
 *   safeToSpend = max(0, p10( min(balance over the horizon) ))
 *
 * The quantile is the risk tolerance. It is never rendered anywhere.
 */

import { RISK_QUANTILE } from "../constants";
import { addDaysIso } from "../dates";
import { quantileSorted } from "./stats";
import type { SimulationResult } from "./monte-carlo";

export interface SafeToSpendResult {
  amount: number;
  /** The date the money runs out, or null when it holds past the horizon. */
  dayZeroDate: string | null;
  daysUntilDayZero: number | null;
  /** Days in a typical month the worker lands below zero, as a countable number. */
  shortfallDays: number;
}

export function safeToSpend(today: string, result: SimulationResult): SafeToSpendResult {
  const amount = Math.max(0, quantileSorted(result.minBalances, RISK_QUANTILE));

  return {
    amount,
    dayZeroDate:
      result.firstShortfallDay === null
        ? null
        : addDaysIso(today, result.firstShortfallDay),
    daysUntilDayZero: result.firstShortfallDay,
    shortfallDays: Math.round(result.shortfallDays),
  };
}
