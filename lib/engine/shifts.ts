/**
 * Dollars → shifts.
 *
 * Bills use whole shifts (`ceil`). Wants and free cash are smaller, so they
 * keep the fraction — "about half a shift" is the unit a daily worker can
 * feel, not a percentage of income.
 */

/** Exact shift count for an amount. Callers format; this stays a number. */
export function dollarsToShifts(amount: number, shiftValue: number): number {
  if (shiftValue <= 0 || amount <= 0) return 0;
  return amount / shiftValue;
}

/** Whole shifts owed for a bill — never round a bill down. */
export function billShifts(amount: number, shiftValue: number): number {
  if (shiftValue <= 0 || amount <= 0) return 0;
  return Math.max(1, Math.ceil(amount / shiftValue));
}

export interface WantInShifts {
  /** Dollars leaving the pocket that aren't attached to a bill. */
  spentToday: number;
  spentTodayShifts: number;
  /** Typical month of discretionary cash-out from this worker's history. */
  typicalMonth: number;
  typicalMonthShifts: number;
  /** What's still free today, restated as shifts of work. */
  freeToday: number;
  freeTodayShifts: number;
}

/**
 * Diff free money against wants, both in dollars and in shifts.
 * Session untagged spends count as today's wants; history supplies the month.
 */
export function wantsInShifts(input: {
  shiftValue: number;
  safeToSpend: number;
  /** Untagged session spends dated today. */
  wantSpendToday: number;
  /** Sum of discretionary spend over the trailing history window. */
  discretionaryHistory: number;
  /** Calendar days covered by that history sum. */
  historyDays: number;
}): WantInShifts {
  const { shiftValue, safeToSpend, wantSpendToday } = input;
  const monthDays = 30;
  const typicalMonth =
    input.historyDays > 0
      ? (input.discretionaryHistory / input.historyDays) * monthDays
      : 0;

  return {
    spentToday: wantSpendToday,
    spentTodayShifts: dollarsToShifts(wantSpendToday, shiftValue),
    typicalMonth: Math.round(typicalMonth),
    typicalMonthShifts: dollarsToShifts(typicalMonth, shiftValue),
    freeToday: Math.max(0, safeToSpend),
    freeTodayShifts: dollarsToShifts(Math.max(0, safeToSpend), shiftValue),
  };
}
