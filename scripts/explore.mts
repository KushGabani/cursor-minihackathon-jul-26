import Database from "better-sqlite3";

const db = new Database("db/dayzero.db", { readonly: true });

const TODAY = "2026-06-26";
const CUTOFF = `${TODAY}T00:00:00`;
const ESSENTIAL = "('groceries','transit','remittance','healthcare')";
const OBLIGATION = "('housing','phone','utilities','debt_payment','childcare','entertainment')";

interface Flow {
  d: string;
  flow: number;
}

const flowStmt = db.prepare(
  `SELECT substr(txn_ts,1,10) d,
          SUM(CASE WHEN direction='credit' THEN amount_cad ELSE -amount_cad END) flow
   FROM transactions WHERE worker_id=? AND txn_ts < ? GROUP BY d ORDER BY d`,
);
const advanceStmt = db.prepare(
  `SELECT substr(requested_at,1,10) d FROM earned_wage_advances
   WHERE worker_id=? AND requested_at < ? ORDER BY requested_at`,
);
const spendStmt = db.prepare(
  `SELECT SUM(CASE WHEN direction='debit' AND category IN ${ESSENTIAL} THEN amount_cad ELSE 0 END) ess,
          SUM(CASE WHEN direction='debit' AND category NOT IN ${ESSENTIAL} AND category NOT IN ${OBLIGATION} THEN amount_cad ELSE 0 END) disc
   FROM transactions WHERE worker_id=? AND txn_ts < ?`,
);
const workerIds = (db.prepare(`SELECT worker_id FROM workers ORDER BY worker_id`).all() as {
  worker_id: string;
}[]).map((r) => r.worker_id);

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

interface Reconstructed {
  workerId: string;
  opening: number;
  pocket: number;
  minBalance: number;
  negativeDays: number;
  advances: number;
  essPerDay: number;
  discPerDay: number;
}

const results: Reconstructed[] = workerIds.map((workerId) => {
  const flows = flowStmt.all(workerId, CUTOFF) as Flow[];
  const advanceDates = (advanceStmt.all(workerId, CUTOFF) as { d: string }[]).map((r) => r.d);

  const cumByDate = new Map<string, number>();
  let cum = 0;
  for (const day of flows) {
    cum += day.flow;
    cumByDate.set(day.d, cum);
  }
  const finalCum = cum;

  // Carry-forward lookup: the balance on a day with no transactions is the
  // balance from the last day that had one.
  const dates = flows.map((f) => f.d);
  const cumAt = (date: string): number => {
    let value = 0;
    for (let i = 0; i < dates.length && dates[i] <= date; i++) value = cumByDate.get(dates[i])!;
    return value;
  };

  const opening =
    advanceDates.length > 0
      ? -median(advanceDates.map(cumAt))
      : -Math.min(0, ...[...cumByDate.values()]);

  let running = opening;
  let minBalance = opening;
  let negativeDays = 0;
  for (const day of flows) {
    running += day.flow;
    if (running < minBalance) minBalance = running;
    if (running < 0) negativeDays++;
  }

  const spend = spendStmt.get(workerId, CUTOFF) as { ess: number; disc: number };

  return {
    workerId,
    opening,
    pocket: opening + finalCum,
    minBalance,
    negativeDays,
    advances: advanceDates.length,
    essPerDay: spend.ess / 86,
    discPerDay: spend.disc / 86,
  };
});

const pockets = results.map((r) => r.pocket).sort((a, b) => a - b);
const q = (p: number) => pockets[Math.floor(p * (pockets.length - 1))];
console.log(`reconstructed pocket  p10 ${q(0.1).toFixed(0)}  p25 ${q(0.25).toFixed(0)}  p50 ${q(0.5).toFixed(0)}  p75 ${q(0.75).toFixed(0)}  p90 ${q(0.9).toFixed(0)}`);
console.log(`positive pockets: ${pockets.filter((p) => p > 0).length}/${pockets.length}`);

const ess = results.map((r) => r.essPerDay).sort((a, b) => a - b);
const disc = results.map((r) => r.discPerDay).sort((a, b) => a - b);
console.log(`essential/day    p10 ${ess[22].toFixed(2)}  p50 ${ess[110].toFixed(2)}  p90 ${ess[198].toFixed(2)}`);
console.log(`discretionary/day p10 ${disc[22].toFixed(2)}  p50 ${disc[110].toFixed(2)}  p90 ${disc[198].toFixed(2)}`);

console.log("\ncandidates with pocket between $150 and $1200, >=2 advances, >=1 negative day:");
const good = results
  .filter((r) => r.pocket >= 150 && r.pocket <= 1200 && r.advances >= 2 && r.negativeDays >= 1)
  .sort((a, b) => a.pocket - b.pocket);
for (const r of good.slice(0, 25)) {
  console.log(
    `  ${r.workerId} pocket ${r.pocket.toFixed(0).padStart(6)} open ${r.opening.toFixed(0).padStart(6)} min ${r.minBalance.toFixed(0).padStart(6)} neg ${String(r.negativeDays).padStart(2)}d adv ${r.advances} ess/d ${r.essPerDay.toFixed(0)} disc/d ${r.discPerDay.toFixed(0)}`,
  );
}
console.log(`(${good.length} total)`);
