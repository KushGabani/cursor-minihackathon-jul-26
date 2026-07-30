/**
 * Bills, restated in shifts.
 *
 * A dollar amount is abstract to someone paid by the day. "Four more shifts"
 * is a plan. Every obligation converts at `ceil(amount / shiftValue)`, and the
 * money the worker already holds (pocket plus wages on the way) is allocated
 * to bills in due-date order so "banked" moves the moment a shift is logged.
 */

import { MOVABLE_DUE_DAY_MAX, MOVABLE_DUE_DAY_MIN } from "../constants";
import { addDaysIso, daysBetweenIso, nextDueDate, weekdayOfIso } from "../dates";
import type { EarningsModel, Obligation } from "./types";

/**
 * A due date is only negotiable when nobody is pulling it automatically, and
 * only within the days every month is guaranteed to have.
 */
export function isMovable(obligation: Obligation): boolean {
  return (
    !obligation.autopay &&
    obligation.dueDay >= MOVABLE_DUE_DAY_MIN &&
    obligation.dueDay <= MOVABLE_DUE_DAY_MAX
  );
}

export interface BillInShifts {
  id: string;
  name: string;
  category: string;
  amount: number;
  dueDay: number;
  dueDate: string;
  autopay: boolean;
  /** Bill Tetris can only move a bill nobody is auto-debiting. */
  movable: boolean;
  shiftsTotal: number;
  shiftsBanked: number;
  /** Dollars still to find before this bill is covered. */
  remaining: number;
  /** Days before the due date this worker would typically work. */
  workingDaysLeft: number;
  paid: boolean;
}

export interface BillsSummary {
  bills: BillInShifts[];
  shiftValue: number;
  totalDue: number;
  totalBanked: number;
}

export function billsInShifts(
  today: string,
  obligations: Obligation[],
  shiftValue: number,
  availableFunds: number,
  earnings: EarningsModel,
  paidObligationIds: Set<string>,
): BillsSummary {
  const dated = obligations.map((obligation) => ({
    obligation,
    dueDate: nextDueDate(today, obligation.dueDay),
  }));

  // Earliest due date claims money first — that's the order the month
  // actually takes it, so it's the order "banked" has to follow.
  dated.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const workRate = earnings.byWeekday.map((slot) =>
    slot.observedDays === 0 ? 0 : slot.workedDays / slot.observedDays,
  );

  let unallocated = Math.max(0, availableFunds);
  let totalDue = 0;
  let totalBanked = 0;

  const bills: BillInShifts[] = dated.map(({ obligation, dueDate }) => {
    const paid = paidObligationIds.has(obligation.id);
    const shiftsTotal = Math.max(1, Math.ceil(obligation.amount / shiftValue));

    const allocated = paid ? obligation.amount : Math.min(unallocated, obligation.amount);
    if (!paid) unallocated -= allocated;

    const shiftsBanked =
      allocated >= obligation.amount
        ? shiftsTotal
        : Math.min(shiftsTotal, Math.floor(allocated / shiftValue));

    let workingDaysLeft = 0;
    const daysLeft = Math.max(0, daysBetweenIso(today, dueDate));
    for (let day = 1; day <= daysLeft; day++) {
      workingDaysLeft += workRate[weekdayOfIso(addDaysIso(today, day))];
    }

    totalDue += obligation.amount;
    totalBanked += allocated;

    return {
      id: obligation.id,
      name: obligation.name,
      category: obligation.category,
      amount: obligation.amount,
      dueDay: obligation.dueDay,
      dueDate,
      autopay: obligation.autopay,
      movable: isMovable(obligation),
      shiftsTotal,
      shiftsBanked,
      remaining: Math.max(0, obligation.amount - allocated),
      workingDaysLeft: Math.round(workingDaysLeft),
      paid,
    };
  });

  return { bills, shiftValue, totalDue, totalBanked };
}

/** Total obligation dollars falling on each day of the month, 1–31. */
export function obligationsByDayOfMonth(obligations: Obligation[]): number[] {
  const byDay = new Array(31).fill(0);
  for (const obligation of obligations) {
    byDay[Math.min(obligation.dueDay, 31) - 1] += obligation.amount;
  }
  return byDay;
}
