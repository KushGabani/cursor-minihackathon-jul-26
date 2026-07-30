/**
 * Seeds db/dayzero.db from the CSVs in data/.
 *
 *   bun run db:seed
 *
 * Safe to re-run: migrations are applied first, then every table is truncated
 * and reloaded, so the database always ends up matching the CSVs exactly.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { DATA_DIR, DB_FILE, MIGRATIONS_DIR } from "../db/paths";
import {
  dailyEarnings,
  earnedWageAdvances,
  recurringObligations,
  schema,
  transactions,
  weeklyCashflowSummary,
  workers,
  type AdvanceStatus,
  type Direction,
  type Frequency,
  type PayMethod,
  type PayType,
  type ShiftType,
} from "../db/schema";

// SQLite caps bound parameters per statement; the widest table has 11 columns,
// so 500 rows per insert stays well inside the limit.
const BATCH_SIZE = 500;

type Row = Record<string, string>;

/**
 * Minimal CSV reader. Verified against all six files: none contain quoted
 * fields or embedded commas, so a split is correct and much faster than a
 * full parser.
 */
function readCsv(fileName: string): Row[] {
  const raw = readFileSync(path.join(DATA_DIR, fileName), "utf-8");
  const lines = raw.split("\n");
  const header = lines[0].trim().split(",");
  const rows: Row[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const cells = line.split(",");
    const row: Row = {};
    for (let c = 0; c < header.length; c++) {
      row[header[c]] = cells[c] ?? "";
    }
    rows.push(row);
  }

  return rows;
}

const num = (v: string) => Number(v);
const bool = (v: string) => v === "1";
const nullableText = (v: string) => (v === "" ? null : v);
const nullableNum = (v: string) => (v === "" ? null : Number(v));

type Db = BetterSQLite3Database<typeof schema>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * A loader is type-erased at the boundary so all six can live in one array,
 * but the row mapper stays fully checked against its own table inside the
 * generic function below.
 */
type SeedTask = {
  file: string;
  clear: (tx: Tx) => void;
  load: (tx: Tx) => number;
};

function loader<T extends SQLiteTable>(l: {
  file: string;
  table: T;
  map: (r: Row) => T["$inferInsert"];
}): SeedTask {
  return {
    file: l.file,
    clear: (tx) => {
      tx.delete(l.table).run();
    },
    load: (tx) => {
      const rows = readCsv(l.file).map(l.map);

      for (let i = 0; i < rows.length; i += BATCH_SIZE) {
        const batch = rows.slice(i, i + BATCH_SIZE);
        tx.insert(l.table)
          .values(batch as T["$inferInsert"][])
          .run();
      }

      return rows.length;
    },
  };
}

// Insertion order matters: workers must exist before the rows referencing them.
const LOADERS = [
  loader({
    file: "workers.csv",
    table: workers,
    map: (r) => ({
      workerId: r.worker_id,
      city: r.city,
      province: r.province,
      occupation: r.occupation,
      payType: r.pay_type as PayType,
      typicalDailyNetCad: num(r.typical_daily_net_cad),
      incomeVolatility: num(r.income_volatility),
      tipShare: num(r.tip_share),
      householdSize: num(r.household_size),
      dependents: num(r.dependents),
      hasBankAccount: bool(r.has_bank_account),
      usesPrepaidCard: bool(r.uses_prepaid_card),
      primaryEmployerId: r.primary_employer_id,
      tenureMonths: num(r.tenure_months),
      hasSideGig: bool(r.has_side_gig),
      commuteMode: r.commute_mode,
      rentBurdenBand: r.rent_burden_band,
    }),
  }),
  loader({
    file: "daily_earnings.csv",
    table: dailyEarnings,
    map: (r) => ({
      earningsId: r.earnings_id,
      workerId: r.worker_id,
      workDate: r.work_date,
      employerId: r.employer_id,
      shiftType: r.shift_type as ShiftType,
      hoursWorked: num(r.hours_worked),
      grossPayCad: num(r.gross_pay_cad),
      tipsCad: num(r.tips_cad),
      deductionsCad: num(r.deductions_cad),
      netPayCad: num(r.net_pay_cad),
      paidSameDay: bool(r.paid_same_day),
      payMethod: r.pay_method as PayMethod,
    }),
  }),
  loader({
    file: "earned_wage_advances.csv",
    table: earnedWageAdvances,
    map: (r) => ({
      advanceId: r.advance_id,
      workerId: r.worker_id,
      requestedAt: r.requested_at,
      amountCad: num(r.amount_cad),
      feeCad: num(r.fee_cad),
      status: r.status as AdvanceStatus,
      repaidAt: nullableText(r.repaid_at),
      repaymentSource: r.repayment_source,
      reasonCode: r.reason_code,
    }),
  }),
  loader({
    file: "recurring_obligations.csv",
    table: recurringObligations,
    map: (r) => ({
      obligationId: r.obligation_id,
      workerId: r.worker_id,
      name: r.name,
      category: r.category,
      amountCad: num(r.amount_cad),
      frequency: r.frequency as Frequency,
      dueDayOfMonth: num(r.due_day_of_month),
      autopay: bool(r.autopay),
      essential: bool(r.essential),
    }),
  }),
  loader({
    file: "transactions.csv",
    table: transactions,
    map: (r) => ({
      txnId: r.txn_id,
      workerId: r.worker_id,
      txnTs: r.txn_ts,
      direction: r.direction as Direction,
      amountCad: num(r.amount_cad),
      category: r.category,
      merchantType: r.merchant_type,
      channel: r.channel,
      isEssential: bool(r.is_essential),
      runningBalanceCad: num(r.running_balance_cad),
      notes: nullableText(r.notes),
    }),
  }),
  loader({
    file: "weekly_cashflow_summary.csv",
    table: weeklyCashflowSummary,
    map: (r) => ({
      workerId: r.worker_id,
      weekStart: r.week_start,
      incomeCad: num(r.income_cad),
      expenseCad: num(r.expense_cad),
      essentialExpenseCad: num(r.essential_expense_cad),
      netCashflowCad: num(r.net_cashflow_cad),
      advancesCount: num(r.advances_count),
      advancesAmountCad: num(r.advances_amount_cad),
      advanceFeesCad: num(r.advance_fees_cad),
      endingBalanceCad: num(r.ending_balance_cad),
      bufferDaysEstimate: nullableNum(r.buffer_days_estimate),
      negativeBalanceFlag: bool(r.negative_balance_flag),
    }),
  }),
];

function seed() {
  const startedAt = Date.now();

  const sqlite = new Database(DB_FILE);
  // Durability doesn't matter for a rebuildable seed; these make it ~5× faster.
  sqlite.pragma("journal_mode = MEMORY");
  sqlite.pragma("synchronous = OFF");

  const db = drizzle(sqlite, { schema, casing: "snake_case" });

  console.log(`→ applying migrations from ${path.relative(process.cwd(), MIGRATIONS_DIR)}`);
  migrate(db, { migrationsFolder: MIGRATIONS_DIR });

  db.transaction((tx) => {
    // Clear children before parents so foreign keys stay satisfied.
    for (const task of [...LOADERS].reverse()) {
      task.clear(tx);
    }

    for (const task of LOADERS) {
      const count = task.load(tx);
      console.log(`  ${task.file.padEnd(28)} ${count.toLocaleString().padStart(7)} rows`);
    }
  });

  sqlite.pragma("journal_mode = WAL");
  sqlite.exec("VACUUM");
  sqlite.exec("ANALYZE");
  sqlite.close();

  console.log(
    `✓ seeded ${path.relative(process.cwd(), DB_FILE)} in ${((Date.now() - startedAt) / 1000).toFixed(2)}s`,
  );
}

seed();
