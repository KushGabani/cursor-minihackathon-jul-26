/**
 * The Replay — proof instead of a claim.
 *
 * Runs the worker's real Apr–Jun rows back through the smoothing buffer and
 * checks, at each advance they actually took, whether the buffer would have
 * covered it. Every advance the buffer covers is a fee they'd have kept.
 *
 * Nothing here is asserted. It's their own history, re-run.
 */

import type { AdvanceRecord, HistoryDay } from "./types";
import { runSmoothing, type SmoothingDay } from "./smoothing";

export interface ReplayResult {
  series: SmoothingDay[];
  /** Advances the buffer would have covered. */
  advancesAvoided: number;
  /** Advances actually taken in the window. */
  advancesTaken: number;
  /** Dollars of fees those avoided advances cost. */
  feesKept: number;
  /** Total fees paid in the window. */
  feesPaid: number;
  negativeDaysBefore: number;
  negativeDaysAfter: number;
  /** The single best day the buffer beat the account by, in dollars. */
  biggestGap: number;
}

export function runReplay(
  history: HistoryDay[],
  advances: AdvanceRecord[],
  dailySalary: number,
  openingBalance: number,
): ReplayResult {
  const run = runSmoothing(history, dailySalary, openingBalance);

  const bufferByDate = new Map(run.series.map((day) => [day.date, day.buffer]));

  let advancesAvoided = 0;
  let feesKept = 0;
  let feesPaid = 0;
  let advancesTaken = 0;

  for (const advance of advances) {
    // Advances requested before the history window has no buffer to test.
    const buffer = bufferByDate.get(advance.date);
    if (buffer === undefined) continue;
    advancesTaken += 1;
    feesPaid += advance.fee;
    // The advance existed to bridge a gap. If the buffer already held the
    // money, the gap never opens and the fee is never charged.
    if (buffer >= advance.amount) {
      advancesAvoided += 1;
      feesKept += advance.fee;
    }
  }

  let biggestGap = 0;
  for (const day of run.series) {
    const gap = day.buffer - day.actual;
    if (gap > biggestGap) biggestGap = gap;
  }

  return {
    series: run.series,
    advancesAvoided,
    advancesTaken,
    feesKept: Math.round(feesKept * 100) / 100,
    feesPaid: Math.round(feesPaid * 100) / 100,
    negativeDaysBefore: run.actualNegativeDays,
    negativeDaysAfter: run.bufferNegativeDays,
    biggestGap: Math.round(biggestGap),
  };
}
