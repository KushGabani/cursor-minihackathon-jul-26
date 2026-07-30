import "server-only";

import { cache } from "react";

import { db, sql } from "@/db";
import { APP_TODAY, MOVABLE_DUE_DAY_MAX, MOVABLE_DUE_DAY_MIN } from "@/lib/constants";

import { getLedgers } from "./ledger";
import type { WorkerSummary } from "./types";
import { workerAlias } from "./worker-alias";

export type { WorkerSummary };

interface WorkerRow {
  worker_id: string;
  occupation: string;
  city: string;
  province: string;
  rent_burden_band: string;
  bill_total: number;
  early_bills: number;
  movable: number;
  employers: number;
  shifts: number;
}

/**
 * The shortlist behind the worker switcher.
 *
 * Two hundred workers is a scroll, not a choice. This ranks them by how much
 * of the product they exercise — a thin balance rather than a comfortable one,
 * bills stacked at the top of the month, at least one bill whose date can
 * move, more than one employer to compare, and a history of advances and
 * negative days worth replaying. The top row becomes the default so the first
 * screen a judge sees has something to say.
 *
 * Ties break on worker id, so the order is stable across runs.
 */
export const listFeaturedWorkers = cache(async function listFeaturedWorkers(): Promise<
  WorkerSummary[]
> {
  const rows = db.all(sql`
      SELECT
        w.worker_id,
        w.occupation,
        w.city,
        w.province,
        w.rent_burden_band,
        COALESCE(o.total, 0) AS bill_total,
        COALESCE(o.early, 0) AS early_bills,
        COALESCE(o.movable, 0) AS movable,
        COALESCE(s.employers, 0) AS employers,
        COALESCE(s.worked, 0) AS shifts
      FROM workers w
      LEFT JOIN (
        SELECT
          worker_id,
          SUM(amount_cad) AS total,
          SUM(CASE WHEN due_day_of_month <= 5 THEN amount_cad ELSE 0 END) AS early,
          SUM(CASE WHEN autopay = 0
                    AND due_day_of_month BETWEEN ${MOVABLE_DUE_DAY_MIN} AND ${MOVABLE_DUE_DAY_MAX}
                   THEN 1 ELSE 0 END) AS movable
        FROM recurring_obligations
        GROUP BY worker_id
      ) o ON o.worker_id = w.worker_id
      LEFT JOIN (
        SELECT worker_id, COUNT(DISTINCT employer_id) AS employers, COUNT(*) AS worked
        FROM daily_earnings
        WHERE work_date < ${APP_TODAY}
        GROUP BY worker_id
      ) s ON s.worker_id = w.worker_id
      WHERE COALESCE(o.total, 0) > 0
    `) as WorkerRow[];

  const ledgers = await getLedgers();

  const scored = rows
    .flatMap((row) => {
      const ledger = ledgers.get(row.worker_id);
      if (!ledger || row.shifts < 25) return [];

      // A comfortable balance has no story; a hopeless one has no fix. The
      // product lives in between — and needs enough living spend for the
      // simulator and the Replay to have something to work with.
      const thinPocket = ledger.pocket > 80 && ledger.pocket < 1200 ? 4 : 0;
      const earlyLoad = row.bill_total > 0 ? (row.early_bills / row.bill_total) * 3 : 0;
      const hasLivingBurn = ledger.essentialPerDay >= 8 ? 2.5 : 0;
      const canSmooth =
        ledger.incomePerDay > ledger.essentialPerDay + ledger.discretionaryPerDay * 0.5 ? 1.5 : 0;

      const score =
        thinPocket +
        earlyLoad +
        hasLivingBurn +
        canSmooth +
        Math.min(row.movable, 3) +
        Math.min(ledger.advanceCount, 6) * 0.5 +
        Math.min(ledger.negativeDays, 40) * 0.05 +
        (row.employers >= 2 ? 2 : 0) +
        (row.rent_burden_band === "severe" ? 1.5 : 0);

      return [{ row, ledger, score }];
    })
    .toSorted((a, b) => b.score - a.score || a.row.worker_id.localeCompare(b.row.worker_id))
    .slice(0, 10);

  return scored.map(({ row, ledger }) => ({
    workerId: row.worker_id,
    alias: workerAlias(row.worker_id),
    occupation: row.occupation,
    city: row.city,
    province: row.province,
    note:
      ledger.advanceCount > 0
        ? `${ledger.advanceCount} advance${ledger.advanceCount === 1 ? "" : "s"} since April`
        : "no advances since April",
  }));
});

export const getDefaultWorkerId = cache(async function getDefaultWorkerId(): Promise<string> {
  const featured = await listFeaturedWorkers();
  return featured[0]?.workerId ?? "W-0001";
});

export const workerExists = cache(async function workerExists(workerId: string): Promise<boolean> {
  return (await getLedgers()).has(workerId);
});
