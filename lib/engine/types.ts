/**
 * The contract between the data layer and the simulator.
 *
 * `WorkerBundle` is the only thing the engine ever sees: a compact, per-worker
 * slice built once on the server. Nothing here is row-level transaction data —
 * that table stays behind the server boundary by construction.
 */

/** Per-weekday empirical earnings, learned from this worker's own history. */
export interface WeekdayEarnings {
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  /** Calendar days of this weekday observed in the history window. */
  observedDays: number;
  /** How many of those were worked. */
  workedDays: number;
  /** Observed net pay on the worked ones — bootstrapped, never fitted. */
  nets: number[];
}

export interface EarningsModel {
  byWeekday: WeekdayEarnings[];
  /** Share of shifts that settle the day they're worked, 0–1. Internal. */
  sameDayRate: number;
  /** Median net over the trailing worked days — the "shift" unit of account. */
  shiftValue: number;
  /** Mean net earned per calendar day, worked or not. */
  meanDailyNet: number;
}

export interface Obligation {
  id: string;
  name: string;
  category: string;
  amount: number;
  dueDay: number;
  /** `false` means the due date is negotiable — Bill Tetris can move it. */
  autopay: boolean;
  essential: boolean;
}

export interface PendingWage {
  id: string;
  /** The day the money lands. */
  date: string;
  amount: number;
  employerId: string;
  payMethod: string;
  workDate: string;
}

export interface EmployerRecord {
  employerId: string;
  shifts: number;
  hours: number;
  net: number;
  tips: number;
}

/** One day of the worker's real history, used by the Replay backtest. */
export interface HistoryDay {
  date: string;
  /** Money that landed in the account that day. */
  credited: number;
  /** Net pay for a shift worked on this date (0 if they didn't work). */
  earned: number;
  /** Essential, non-obligation spend that day. */
  essentialSpend: number;
  /** Discretionary spend that day. */
  discretionarySpend: number;
  /** Obligation payments that cleared that day. */
  obligationSpend: number;
  /** Reconstructed closing balance — see `lib/data/ledger.ts`. */
  balance: number;
}

export interface AdvanceRecord {
  id: string;
  date: string;
  amount: number;
  fee: number;
  reason: string;
}

export interface WorkerProfile {
  workerId: string;
  alias: string;
  occupation: string;
  city: string;
  province: string;
  commuteMode: string;
  dependents: number;
  householdSize: number;
  rentBurdenBand: string;
  primaryEmployerId: string;
}

export interface WorkerBundle {
  profile: WorkerProfile;
  today: string;
  /** Reconstructed account balance as of today. */
  openingBalance: number;
  /** Balance the day before history starts — the Replay's shared starting line. */
  historyOpeningBalance: number;
  earnings: EarningsModel;
  obligations: Obligation[];
  pendingWages: PendingWage[];
  /** Baseline essential burn per day, excluding obligations. */
  essentialDailySpend: number;
  employers: EmployerRecord[];
  history: HistoryDay[];
  advances: AdvanceRecord[];
  /** Daily net across every calendar day of history, zeros included. */
  dailyNetSeries: number[];
}

/* ------------------------------------------------------------------------ */
/* Session overlays                                                          */
/* ------------------------------------------------------------------------ */

export interface LoggedEarning {
  id: string;
  date: string;
  /** What actually reached the worker. Never derived from hours × a wage. */
  takeHome: number;
  tips: number | null;
  hours: number | null;
  /** `false` means it feeds Money on the way instead of the pocket. */
  paidNow: boolean;
  employerId: string | null;
}

export interface LoggedSpend {
  id: string;
  date: string;
  amount: number;
  /** Set when the spend clears a known bill rather than being untagged cash. */
  obligationId: string | null;
}

/**
 * Everything the worker has changed this session, layered on top of the
 * server snapshot. Kept small and stably ordered so it can key a query.
 */
export interface SessionOverlays {
  earnings: LoggedEarning[];
  spends: LoggedSpend[];
  /** obligation id → new due day of month. */
  movedBills: Record<string, number>;
  /** Pending wages the worker has marked as landed. */
  landedWageIds: string[];
}

export const EMPTY_OVERLAYS: SessionOverlays = {
  earnings: [],
  spends: [],
  movedBills: {},
  landedWageIds: [],
};
