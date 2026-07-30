import { sql } from "drizzle-orm";
import { index, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { integer } from "drizzle-orm/sqlite-core";

/** Literal unions kept as string columns — SQLite has no enum type. */
export type PayType = "daily" | "gig" | "weekly" | "biweekly";
export type ShiftType = "day" | "evening" | "night" | "split";
export type PayMethod = "cash" | "direct_deposit" | "etransfer" | "payroll_card";
export type AdvanceStatus = "repaid" | "outstanding" | "cancelled";
export type Frequency = "monthly" | "biweekly";
export type Direction = "debit" | "credit";

export const workers = sqliteTable("workers", {
  workerId: text("worker_id").primaryKey(),
  city: text("city").notNull(),
  province: text("province").notNull(),
  occupation: text("occupation").notNull(),
  payType: text("pay_type").$type<PayType>().notNull(),
  typicalDailyNetCad: real("typical_daily_net_cad").notNull(),
  incomeVolatility: real("income_volatility").notNull(),
  tipShare: real("tip_share").notNull(),
  householdSize: integer("household_size").notNull(),
  dependents: integer("dependents").notNull(),
  hasBankAccount: integer("has_bank_account", { mode: "boolean" }).notNull(),
  usesPrepaidCard: integer("uses_prepaid_card", { mode: "boolean" }).notNull(),
  primaryEmployerId: text("primary_employer_id").notNull(),
  tenureMonths: integer("tenure_months").notNull(),
  hasSideGig: integer("has_side_gig", { mode: "boolean" }).notNull(),
  commuteMode: text("commute_mode").notNull(),
  rentBurdenBand: text("rent_burden_band").notNull(),
});

/**
 * One row per shift worked. `paidSameDay` is the field that drives "Money on
 * the way" — only ~40% of shifts settle the day they are worked.
 */
export const dailyEarnings = sqliteTable(
  "daily_earnings",
  {
    earningsId: text("earnings_id").primaryKey(),
    workerId: text("worker_id")
      .notNull()
      .references(() => workers.workerId),
    workDate: text("work_date").notNull(), // ISO date, YYYY-MM-DD
    employerId: text("employer_id").notNull(),
    shiftType: text("shift_type").$type<ShiftType>().notNull(),
    hoursWorked: real("hours_worked").notNull(),
    grossPayCad: real("gross_pay_cad").notNull(),
    tipsCad: real("tips_cad").notNull(),
    deductionsCad: real("deductions_cad").notNull(),
    netPayCad: real("net_pay_cad").notNull(),
    paidSameDay: integer("paid_same_day", { mode: "boolean" }).notNull(),
    payMethod: text("pay_method").$type<PayMethod>().notNull(),
  },
  (t) => [
    index("daily_earnings_worker_idx").on(t.workerId),
    index("daily_earnings_worker_date_idx").on(t.workerId, t.workDate),
  ],
);

/** The villain: fees paid to unlock wages the worker had already earned. */
export const earnedWageAdvances = sqliteTable(
  "earned_wage_advances",
  {
    advanceId: text("advance_id").primaryKey(),
    workerId: text("worker_id")
      .notNull()
      .references(() => workers.workerId),
    requestedAt: text("requested_at").notNull(), // ISO datetime
    amountCad: real("amount_cad").notNull(),
    feeCad: real("fee_cad").notNull(),
    status: text("status").$type<AdvanceStatus>().notNull(),
    repaidAt: text("repaid_at"), // null while outstanding or cancelled
    repaymentSource: text("repayment_source").notNull(),
    reasonCode: text("reason_code").notNull(),
  },
  (t) => [index("advances_worker_idx").on(t.workerId)],
);

/** Bill Tetris operates on these — `autopay = false` means the date is movable. */
export const recurringObligations = sqliteTable(
  "recurring_obligations",
  {
    obligationId: text("obligation_id").primaryKey(),
    workerId: text("worker_id")
      .notNull()
      .references(() => workers.workerId),
    name: text("name").notNull(),
    category: text("category").notNull(),
    amountCad: real("amount_cad").notNull(),
    frequency: text("frequency").$type<Frequency>().notNull(),
    dueDayOfMonth: integer("due_day_of_month").notNull(),
    autopay: integer("autopay", { mode: "boolean" }).notNull(),
    essential: integer("essential", { mode: "boolean" }).notNull(),
  },
  (t) => [index("obligations_worker_idx").on(t.workerId)],
);

export const transactions = sqliteTable(
  "transactions",
  {
    txnId: text("txn_id").primaryKey(),
    workerId: text("worker_id")
      .notNull()
      .references(() => workers.workerId),
    txnTs: text("txn_ts").notNull(), // ISO datetime
    direction: text("direction").$type<Direction>().notNull(),
    amountCad: real("amount_cad").notNull(),
    category: text("category").notNull(),
    merchantType: text("merchant_type").notNull(),
    channel: text("channel").notNull(),
    isEssential: integer("is_essential", { mode: "boolean" }).notNull(),
    runningBalanceCad: real("running_balance_cad").notNull(),
    notes: text("notes"),
  },
  (t) => [
    index("transactions_worker_idx").on(t.workerId),
    index("transactions_worker_ts_idx").on(t.workerId, t.txnTs),
    index("transactions_category_idx").on(t.category),
  ],
);

/** Provided aggregates — used to sanity-check our own simulator output. */
export const weeklyCashflowSummary = sqliteTable(
  "weekly_cashflow_summary",
  {
    workerId: text("worker_id")
      .notNull()
      .references(() => workers.workerId),
    weekStart: text("week_start").notNull(), // ISO date, Monday
    incomeCad: real("income_cad").notNull(),
    expenseCad: real("expense_cad").notNull(),
    essentialExpenseCad: real("essential_expense_cad").notNull(),
    netCashflowCad: real("net_cashflow_cad").notNull(),
    advancesCount: integer("advances_count").notNull(),
    advancesAmountCad: real("advances_amount_cad").notNull(),
    advanceFeesCad: real("advance_fees_cad").notNull(),
    endingBalanceCad: real("ending_balance_cad").notNull(),
    bufferDaysEstimate: real("buffer_days_estimate"),
    negativeBalanceFlag: integer("negative_balance_flag", { mode: "boolean" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.workerId, t.weekStart] }),
    index("weekly_worker_idx").on(t.workerId),
  ],
);

export type Worker = typeof workers.$inferSelect;
export type DailyEarning = typeof dailyEarnings.$inferSelect;
export type EarnedWageAdvance = typeof earnedWageAdvances.$inferSelect;
export type RecurringObligation = typeof recurringObligations.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type WeeklyCashflow = typeof weeklyCashflowSummary.$inferSelect;

export const schema = {
  workers,
  dailyEarnings,
  earnedWageAdvances,
  recurringObligations,
  transactions,
  weeklyCashflowSummary,
};

/** Re-exported so callers can drop to raw SQL without a second import. */
export { sql };
