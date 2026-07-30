import "server-only";

import { cache } from "react";
import { and, asc, eq, lt, lte } from "drizzle-orm";

import {
  db,
  dailyEarnings,
  earnedWageAdvances,
  recurringObligations,
  workers,
} from "@/db";
import { APP_TODAY, HISTORY_START, SETTLEMENT_LAG_DAYS } from "@/lib/constants";
import { addDaysIso } from "@/lib/dates";
import { buildEarningsModel } from "@/lib/engine/earnings-model";
import type {
  AdvanceRecord,
  EmployerRecord,
  HistoryDay,
  Obligation,
  PendingWage,
  WorkerBundle,
} from "@/lib/engine/types";

import { getLedger } from "./ledger";
import { workerAlias } from "./worker-alias";

/** Trailing window for the baseline essential burn. */
const ESSENTIAL_WINDOW_DAYS = 60;

/**
 * Builds the compact per-worker slice the engine and the client both run on.
 *
 * Wrapped in `React.cache` so a Server Component and a prefetch in the same
 * request share one set of queries.
 */
export const getWorkerBundle = cache(async function getWorkerBundle(
  workerId: string,
): Promise<WorkerBundle | null> {
  const today = APP_TODAY;
  // The balance is as of the close of yesterday: today hasn't happened yet,
  // which is the whole reason the worker is about to log it.
  const historyEnd = addDaysIso(today, -1);

  const [[worker], ledger] = await Promise.all([
    db.select().from(workers).where(eq(workers.workerId, workerId)).limit(1),
    getLedger(workerId),
  ]);

  if (!worker || !ledger) return null;

  const [earningRows, obligationRows, advanceRows] = await Promise.all([
    db
      .select()
      .from(dailyEarnings)
      .where(and(eq(dailyEarnings.workerId, workerId), lte(dailyEarnings.workDate, historyEnd)))
      .orderBy(asc(dailyEarnings.workDate)),
    db.select().from(recurringObligations).where(eq(recurringObligations.workerId, workerId)),
    db
      .select()
      .from(earnedWageAdvances)
      .where(
        and(
          eq(earnedWageAdvances.workerId, workerId),
          lt(earnedWageAdvances.requestedAt, `${today}T00:00:00`),
        ),
      ),
  ]);

  const earningByDate = new Map(earningRows.map((row) => [row.workDate, row]));

  const history: HistoryDay[] = ledger.days.map((day) => ({
    date: day.date,
    credited: day.credited,
    earned: earningByDate.get(day.date)?.netPayCad ?? 0,
    essentialSpend: day.essentialSpend,
    discretionarySpend: day.discretionarySpend,
    obligationSpend: day.obligationSpend,
    balance: day.balance,
  }));

  const essentialWindowStart = addDaysIso(historyEnd, -ESSENTIAL_WINDOW_DAYS);
  const essentialTotal = history
    .filter((day) => day.date > essentialWindowStart)
    .reduce((total, day) => total + day.essentialSpend, 0);

  /* -- Wages worked but not yet landed ------------------------------------- */

  const pendingWages: PendingWage[] = earningRows
    .filter((row) => !row.paidSameDay)
    .map((row) => ({
      id: row.earningsId,
      date: addDaysIso(row.workDate, SETTLEMENT_LAG_DAYS),
      amount: row.netPayCad,
      employerId: row.employerId,
      payMethod: row.payMethod,
      workDate: row.workDate,
    }))
    .filter((wage) => wage.date >= today)
    .toSorted((a, b) => a.date.localeCompare(b.date));

  /* -- Per-employer totals for Worth it ------------------------------------ */

  const employerTotals = new Map<string, EmployerRecord>();
  for (const row of earningRows) {
    let record = employerTotals.get(row.employerId);
    if (!record) {
      record = { employerId: row.employerId, shifts: 0, hours: 0, net: 0, tips: 0 };
      employerTotals.set(row.employerId, record);
    }
    record.shifts += 1;
    record.hours += row.hoursWorked;
    record.net += row.netPayCad;
    record.tips += row.tipsCad;
  }

  const obligations: Obligation[] = obligationRows
    .map((row) => ({
      id: row.obligationId,
      name: row.name,
      category: row.category,
      amount: row.amountCad,
      dueDay: row.dueDayOfMonth,
      autopay: row.autopay,
      essential: row.essential,
    }))
    .toSorted((a, b) => a.dueDay - b.dueDay);

  const advances: AdvanceRecord[] = advanceRows
    .map((row) => ({
      id: row.advanceId,
      date: row.requestedAt.slice(0, 10),
      amount: row.amountCad,
      fee: row.feeCad,
      reason: row.reasonCode,
    }))
    .toSorted((a, b) => a.date.localeCompare(b.date));

  return {
    profile: {
      workerId: worker.workerId,
      alias: workerAlias(worker.workerId),
      occupation: worker.occupation,
      city: worker.city,
      province: worker.province,
      commuteMode: worker.commuteMode,
      dependents: worker.dependents,
      householdSize: worker.householdSize,
      rentBurdenBand: worker.rentBurdenBand,
      primaryEmployerId: worker.primaryEmployerId,
    },
    today,
    openingBalance: ledger.pocket,
    historyOpeningBalance: ledger.openingBalance,
    earnings: buildEarningsModel(
      earningRows.map((row) => ({
        workDate: row.workDate,
        netPay: row.netPayCad,
        paidSameDay: row.paidSameDay,
      })),
      HISTORY_START,
      historyEnd,
    ),
    obligations,
    pendingWages,
    essentialDailySpend: essentialTotal / ESSENTIAL_WINDOW_DAYS,
    employers: [...employerTotals.values()].toSorted((a, b) => b.shifts - a.shifts),
    history,
    advances,
    dailyNetSeries: history.map((day) => day.earned),
  };
});
