/**
 * The orchestrator: one worker snapshot plus this session's changes in, one
 * payload out. Every surface on the page reads from this object, so the
 * headline number and the calendar can never disagree.
 *
 * Runs on the server. The Monte Carlo and the Bill Tetris search are the two
 * expensive pieces, and neither belongs in a phone's main thread.
 */

import { HORIZON_DAYS, SETTLEMENT_LAG_DAYS } from "../constants";
import { addDaysIso, dayOfMonthIso, daysBetweenIso } from "../dates";
import { WEEKDAY_LABELS_SHORT } from "../format";
import { billsInShifts, obligationsByDayOfMonth, type BillInShifts } from "./bills";
import { weekdayExpectedEarnings, withLoggedShifts } from "./earnings-model";
import { simulate, type DailyLiability } from "./monte-carlo";
import { runReplay, type ReplayResult } from "./replay";
import { safeToSpend } from "./safe-to-spend";
import { wantsInShifts, type WantInShifts } from "./shifts";
import { buildSmoothingPlan, runSmoothing } from "./smoothing";
import { searchDueDates, type TetrisResult } from "./tetris";
import { rankEmployers, type WorthItResult } from "./worth-it";
import type {
  Obligation,
  PendingWage,
  SessionOverlays,
  WorkerBundle,
  WorkerProfile,
} from "./types";

export interface BalanceBandPoint {
  date: string;
  day: number;
  low: number;
  mid: number;
  high: number;
}

export interface WeekdayRhythmPoint {
  weekday: number;
  label: string;
  /** Typical dollars earned on this weekday, days off included. */
  typical: number;
  /** 0–1 shading strength for the calendar. Never rendered as a number. */
  heat: number;
}

export interface MonthDayLoad {
  day: number;
  amount: number;
}

export interface SmoothingState {
  dailySalary: number;
  buffer: number;
  /** Quiet days the buffer could carry on its own. */
  coversDays: number;
  /** What the worker actually took home today, for the surplus/draw line. */
  earnedToday: number;
  /** Positive when today's earnings top the buffer up, negative when it pays out. */
  todaySurplus: number;
  /** True when the bills alone outrun the income and no salary is sustainable. */
  underwater: boolean;
}

export interface Insights {
  profile: WorkerProfile;
  today: string;
  pocket: number;
  onTheWay: number;
  pendingWages: PendingWage[];
  spentToday: number;
  /** Untagged cash-out today — wants, not bill payments. */
  wantSpendToday: number;
  safeToSpend: number;
  dayZeroDate: string | null;
  daysUntilDayZero: number | null;
  shortfallDays: number;
  balanceBand: BalanceBandPoint[];
  tripwires: DailyLiability[];
  runsOutDay: number | null;
  shiftValue: number;
  bills: BillInShifts[];
  billsDueSoon: number;
  weekdayRhythm: WeekdayRhythmPoint[];
  billsByDayOfMonth: MonthDayLoad[];
  /** Free cash vs wants, both restated as shifts of work. */
  wants: WantInShifts;
  smoothing: SmoothingState;
  worthIt: WorthItResult;
  tetris: TetrisResult;
  replay: ReplayResult;
  advancesTaken: number;
  advanceFeesPaid: number;
}

export function computeInsights(
  bundle: WorkerBundle,
  overlays: SessionOverlays,
): Insights {
  const { today } = bundle;

  /* -- 1. Fold the session's changes into the snapshot -------------------- */

  const earnings = withLoggedShifts(
    bundle.earnings,
    overlays.earnings.map((entry) => ({ date: entry.date, takeHome: entry.takeHome })),
  );

  const landed = new Set(overlays.landedWageIds);

  const sessionWages: PendingWage[] = overlays.earnings
    .filter((entry) => !entry.paidNow)
    .map((entry) => ({
      id: entry.id,
      date: addDaysIso(entry.date, SETTLEMENT_LAG_DAYS),
      amount: entry.takeHome,
      employerId: entry.employerId ?? bundle.profile.primaryEmployerId,
      payMethod: "direct_deposit",
      workDate: entry.date,
    }));

  const allWages = [...bundle.pendingWages, ...sessionWages];
  const pendingWages = allWages
    .filter((wage) => !landed.has(wage.id))
    .toSorted((a, b) => a.date.localeCompare(b.date));

  const landedTotal = allWages
    .filter((wage) => landed.has(wage.id))
    .reduce((total, wage) => total + wage.amount, 0);

  const loggedNow = overlays.earnings
    .filter((entry) => entry.paidNow)
    .reduce((total, entry) => total + entry.takeHome, 0);

  const spentTotal = overlays.spends.reduce((total, spend) => total + spend.amount, 0);
  const spentToday = overlays.spends
    .filter((spend) => spend.date === today)
    .reduce((total, spend) => total + spend.amount, 0);
  // Untagged cash-out is a want. Attaching to a bill is settling an obligation.
  const wantSpendToday = overlays.spends
    .filter((spend) => spend.date === today && spend.obligationId === null)
    .reduce((total, spend) => total + spend.amount, 0);

  const pocket = bundle.openingBalance + loggedNow + landedTotal - spentTotal;
  const onTheWay = pendingWages.reduce((total, wage) => total + wage.amount, 0);

  const paidObligationIds = new Set(
    overlays.spends
      .map((spend) => spend.obligationId)
      .filter((id): id is string => id !== null),
  );

  const obligations: Obligation[] = bundle.obligations.map((obligation) => ({
    ...obligation,
    dueDay: overlays.movedBills[obligation.id] ?? obligation.dueDay,
  }));

  // A bill already settled this session stops being a liability in the horizon.
  const liveObligations = obligations.filter((o) => !paidObligationIds.has(o.id));

  /* -- 2. One simulation pass feeds the headline, the band and Day Zero --- */

  const simulationInput = {
    seed: `${bundle.profile.workerId}:${today}`,
    today,
    openingBalance: pocket,
    earnings,
    obligations: liveObligations,
    pendingWages,
    essentialDailySpend: bundle.essentialDailySpend,
  };

  const simulation = simulate(simulationInput);
  const headline = safeToSpend(today, simulation);

  /* -- 3. Derived surfaces ------------------------------------------------ */

  const billsSummary = billsInShifts(
    today,
    obligations,
    earnings.shiftValue,
    pocket + onTheWay,
    earnings,
    paidObligationIds,
  );

  const smoothingPlan = buildSmoothingPlan(earnings, obligations, bundle.history);
  // Both paths start from the same March 31st balance, so any daylight between
  // them at the end is the mechanism, not the starting line.
  const smoothingRun = runSmoothing(
    bundle.history,
    smoothingPlan.dailySalary,
    bundle.historyOpeningBalance,
  );

  const replay = runReplay(
    bundle.history,
    bundle.advances,
    smoothingPlan.dailySalary,
    bundle.historyOpeningBalance,
  );

  const averageAdvanceFee =
    bundle.advances.length > 0
      ? bundle.advances.reduce((total, advance) => total + advance.fee, 0) /
        bundle.advances.length
      : 0;

  const tetris = searchDueDates({ ...simulationInput, averageAdvanceFee });

  const expectedByWeekday = weekdayExpectedEarnings(earnings);
  const peakWeekday = Math.max(...expectedByWeekday, 1);
  const weekdayRhythm: WeekdayRhythmPoint[] = expectedByWeekday.map((typical, weekday) => ({
    weekday,
    label: WEEKDAY_LABELS_SHORT[weekday],
    typical: Math.round(typical),
    heat: typical / peakWeekday,
  }));

  const billsByDayOfMonth: MonthDayLoad[] = obligationsByDayOfMonth(obligations)
    .map((amount, index) => ({ day: index + 1, amount }))
    .slice(0, 28);

  const earnedToday = overlays.earnings
    .filter((entry) => entry.date === today)
    .reduce((total, entry) => total + entry.takeHome, 0);

  const buffer = Math.max(0, smoothingRun.closingBuffer);
  const dailyBurn = smoothingPlan.dailySalary + smoothingPlan.dailyObligationLoad;

  const billsDueSoon = billsSummary.bills.filter(
    (bill) => !bill.paid && daysBetweenIso(today, bill.dueDate) <= 7,
  ).length;

  const discretionaryHistory = bundle.history.reduce(
    (total, day) => total + day.discretionarySpend,
    0,
  );

  const wants = wantsInShifts({
    shiftValue: earnings.shiftValue,
    safeToSpend: headline.amount,
    wantSpendToday,
    discretionaryHistory,
    historyDays: bundle.history.length,
  });

  return {
    profile: bundle.profile,
    today,
    pocket,
    onTheWay,
    pendingWages,
    spentToday,
    wantSpendToday,
    safeToSpend: headline.amount,
    dayZeroDate: headline.dayZeroDate,
    daysUntilDayZero: headline.daysUntilDayZero,
    shortfallDays: headline.shortfallDays,
    balanceBand: simulation.band,
    tripwires: simulation.liabilities,
    runsOutDay: simulation.firstShortfallDay,
    shiftValue: earnings.shiftValue,
    bills: billsSummary.bills,
    billsDueSoon,
    weekdayRhythm,
    billsByDayOfMonth,
    wants,
    smoothing: {
      dailySalary: smoothingPlan.dailySalary,
      buffer: Math.round(buffer),
      coversDays: dailyBurn > 0 ? Math.floor(buffer / dailyBurn) : 0,
      earnedToday,
      todaySurplus: Math.round(earnedToday - smoothingPlan.dailySalary),
      underwater: smoothingPlan.underwater,
    },
    worthIt: rankEmployers(bundle.employers),
    tetris,
    replay,
    advancesTaken: bundle.advances.length,
    advanceFeesPaid: Math.round(
      bundle.advances.reduce((total, advance) => total + advance.fee, 0) * 100,
    ) / 100,
  };
}

/** Convenience for the calendar: which day of the month a bill now sits on. */
export function billDueDayOf(bill: BillInShifts): number {
  return dayOfMonthIso(bill.dueDate);
}

export { HORIZON_DAYS };
