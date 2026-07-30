import "server-only";

import { db, sql } from "@/db";
import { APP_TODAY, HISTORY_START } from "@/lib/constants";
import { addDaysIso, eachIsoDay } from "@/lib/dates";
import { median } from "@/lib/engine/stats";

/**
 * Reconstructing each worker's account balance.
 *
 * The dataset ships a `running_balance_cad` column, and it does not survive
 * contact with its own ledger: for one worker it reads 5382 → 452 → 581 → -842
 * → 1887 on consecutive rows that only moved a few hundred dollars between
 * them. It's a random walk bolted onto real transactions, and every number in
 * this product would inherit that noise.
 *
 * The flows themselves are sound — credits reconcile against `daily_earnings`,
 * and the monthly obligation debits land where `recurring_obligations` says
 * they should. So the balance gets rebuilt by accumulating the flows, which
 * leaves exactly one unknown: where the account stood on April 1st.
 *
 * That opening figure is anchored on the advances. A worker pays a fee to
 * unlock wages they've already earned at the moment they have nothing left, so
 * an advance request is a dated marker reading "balance ≈ 0 here". Taking the
 * median across every advance in the window fixes the level without letting a
 * single unusual day set it. Workers who never took an advance never hit zero,
 * so their opening balance is set to keep the lowest point of their history at
 * zero instead.
 *
 * Reconstruction runs once per process — the snapshot never changes — and the
 * transaction table is reduced to daily totals here so it can't leak further
 * up the stack.
 */

export interface LedgerDay {
  date: string;
  /** Money that landed in the account that day. */
  credited: number;
  /** Debits that match a recurring obligation. */
  obligationSpend: number;
  /** Essential debits that aren't obligations — groceries, transit, meds. */
  essentialSpend: number;
  /** Everything else that left the account. */
  discretionarySpend: number;
  /** Reconstructed close-of-day balance. */
  balance: number;
}

export interface WorkerLedger {
  workerId: string;
  openingBalance: number;
  /** Close-of-day balance on the last day of history. */
  pocket: number;
  days: LedgerDay[];
  lowestBalance: number;
  negativeDays: number;
  advanceCount: number;
  advanceFees: number;
  incomePerDay: number;
  essentialPerDay: number;
  discretionaryPerDay: number;
}

interface FlowRow {
  worker_id: string;
  date: string;
  credited: number;
  obligation: number;
  essential: number;
  discretionary: number;
}

interface AdvanceRow {
  worker_id: string;
  date: string;
  fee: number;
}

const OBLIGATION_SQL = sql`('housing','phone','utilities','debt_payment','childcare','entertainment')`;

let ledgersPromise: Promise<Map<string, WorkerLedger>> | null = null;

export function getLedgers(): Promise<Map<string, WorkerLedger>> {
  ledgersPromise ??= buildLedgers();
  return ledgersPromise;
}

export async function getLedger(workerId: string): Promise<WorkerLedger | undefined> {
  return (await getLedgers()).get(workerId);
}

async function buildLedgers(): Promise<Map<string, WorkerLedger>> {
  const cutoff = `${APP_TODAY}T00:00:00`;
  const historyEnd = addDaysIso(APP_TODAY, -1);
  const calendar = eachIsoDay(HISTORY_START, historyEnd);

  const flowRows = db.all(sql`
      SELECT
        worker_id,
        substr(txn_ts, 1, 10) AS date,
        SUM(CASE WHEN direction = 'credit' THEN amount_cad ELSE 0 END) AS credited,
        SUM(CASE WHEN direction = 'debit' AND category IN ${OBLIGATION_SQL}
                 THEN amount_cad ELSE 0 END) AS obligation,
        SUM(CASE WHEN direction = 'debit' AND is_essential = 1 AND category NOT IN ${OBLIGATION_SQL}
                 THEN amount_cad ELSE 0 END) AS essential,
        SUM(CASE WHEN direction = 'debit' AND is_essential = 0 AND category NOT IN ${OBLIGATION_SQL}
                 THEN amount_cad ELSE 0 END) AS discretionary
      FROM transactions
      WHERE txn_ts < ${cutoff}
      GROUP BY worker_id, date
      ORDER BY worker_id, date
    `) as FlowRow[];

  const advanceRows = db.all(sql`
      SELECT worker_id, substr(requested_at, 1, 10) AS date, fee_cad AS fee
      FROM earned_wage_advances
      WHERE requested_at < ${cutoff}
      ORDER BY worker_id, requested_at
    `) as AdvanceRow[];

  const flowsByWorker = groupBy(flowRows, (row) => row.worker_id);
  const advancesByWorker = groupBy(advanceRows, (row) => row.worker_id);

  const ledgers = new Map<string, WorkerLedger>();

  for (const [workerId, rows] of flowsByWorker) {
    const flowByDate = new Map(rows.map((row) => [row.date, row]));
    const advances = advancesByWorker.get(workerId) ?? [];

    // Pass one: cumulative flow from a zero start, carried across quiet days.
    const cumulative = new Map<string, number>();
    let running = 0;
    for (const date of calendar) {
      const flow = flowByDate.get(date);
      if (flow) {
        running += flow.credited - flow.obligation - flow.essential - flow.discretionary;
      }
      cumulative.set(date, running);
    }

    // Pass two: shift the whole series so the anchor days sit at zero.
    const openingBalance =
      advances.length > 0
        ? -median(advances.map((advance) => cumulative.get(advance.date) ?? 0))
        : -Math.min(0, ...cumulative.values());

    const days: LedgerDay[] = [];
    let lowestBalance = openingBalance;
    let negativeDays = 0;
    let essentialTotal = 0;
    let discretionaryTotal = 0;
    let creditedTotal = 0;

    for (const date of calendar) {
      const flow = flowByDate.get(date);
      const balance = openingBalance + (cumulative.get(date) ?? 0);
      if (balance < lowestBalance) lowestBalance = balance;
      if (balance < 0) negativeDays += 1;
      essentialTotal += flow?.essential ?? 0;
      discretionaryTotal += flow?.discretionary ?? 0;
      creditedTotal += flow?.credited ?? 0;

      days.push({
        date,
        credited: flow?.credited ?? 0,
        obligationSpend: flow?.obligation ?? 0,
        essentialSpend: flow?.essential ?? 0,
        discretionarySpend: flow?.discretionary ?? 0,
        balance,
      });
    }

    ledgers.set(workerId, {
      workerId,
      openingBalance,
      pocket: days.at(-1)?.balance ?? openingBalance,
      days,
      lowestBalance,
      negativeDays,
      advanceCount: advances.length,
      advanceFees: advances.reduce((total, advance) => total + advance.fee, 0),
      incomePerDay: creditedTotal / calendar.length,
      essentialPerDay: essentialTotal / calendar.length,
      discretionaryPerDay: discretionaryTotal / calendar.length,
    });
  }

  return ledgers;
}

function groupBy<T>(rows: T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const bucket = groups.get(key);
    if (bucket) bucket.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}
