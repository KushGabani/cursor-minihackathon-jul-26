/**
 * Dev-only sanity check: prints the featured shortlist and the insight payload
 * for a worker. Run with the react-server condition so the `server-only` guard
 * resolves to its no-op build:
 *
 *   node --conditions react-server --import tsx/esm scripts/inspect.mts [workerId]
 */

import { listFeaturedWorkers, getDefaultWorkerId } from "../lib/data/workers";
import { getWorkerBundle } from "../lib/data/worker-bundle";
import { computeInsights } from "../lib/engine/insights";
import { EMPTY_OVERLAYS } from "../lib/engine/types";
import { money, moneyPerHour, shifts } from "../lib/format";

const featured = await listFeaturedWorkers();
console.log("featured:");
for (const worker of featured) {
  console.log(
    `  ${worker.workerId}  ${worker.alias.padEnd(12)} ${worker.occupation.padEnd(28)} ${worker.city.padEnd(11)} ${worker.note}`,
  );
}

const workerId = process.argv[2] ?? (await getDefaultWorkerId());
const bundle = await getWorkerBundle(workerId);
if (!bundle) throw new Error(`no worker ${workerId}`);

const started = performance.now();
const insights = computeInsights(bundle, EMPTY_OVERLAYS);
const elapsed = performance.now() - started;

const p = insights.profile;
console.log(`\n=== ${workerId} ${p.alias} — ${p.occupation}, ${p.city} (rent burden: ${p.rentBurdenBand}) ===`);
console.log(`computed in ${elapsed.toFixed(0)}ms`);
console.log(`pocket            ${money(insights.pocket)}`);
console.log(`on the way        ${money(insights.onTheWay)} across ${insights.pendingWages.length}`);
console.log(`essential/day     ${money(bundle.essentialDailySpend)}`);
console.log(`safe to spend     ${money(insights.safeToSpend)}`);
console.log(`day zero          ${insights.dayZeroDate ?? "none"} (${insights.daysUntilDayZero ?? "-"} days)`);
console.log(`short days/month  ${insights.shortfallDays.toFixed(1)}`);
console.log(`shift value       ${money(insights.shiftValue)}`);
console.log(
  `daily salary      ${money(insights.smoothing.dailySalary)}  buffer ${money(insights.smoothing.buffer)} covers ${insights.smoothing.coversDays}d  underwater=${insights.smoothing.underwater}`,
);
console.log(`advances          ${insights.advancesTaken} costing ${money(insights.advanceFeesPaid)}`);

console.log("\nbills:");
for (const bill of insights.bills) {
  console.log(
    `  ${bill.dueDate}  ${bill.name.padEnd(26)} ${money(bill.amount).padStart(7)}  ${shifts(bill.shiftsTotal).padStart(9)} (${bill.shiftsBanked} banked)  ${bill.movable ? "movable" : "autopay"}`,
  );
}

console.log("\npending wages:");
for (const wage of insights.pendingWages) {
  console.log(`  ${wage.date}  ${money(wage.amount).padStart(7)}  ${wage.employerId}  ${wage.payMethod}`);
}

const t = insights.tetris;
console.log(`\ntetris: ${t.movableCount} movable, baseline ${t.baselineShortDays} short days`);
if (t.suggestion) {
  console.log(
    `  move ${t.suggestion.obligationName} from the ${t.suggestion.fromDay} to the ${t.suggestion.toDay}: ${t.suggestion.shortDaysBefore} → ${t.suggestion.shortDaysAfter} short days, ${money(t.feesAvoidedPerYear)}/yr`,
  );
}
for (const move of t.moves.slice(1)) {
  console.log(`  also: ${move.obligationName} ${move.fromDay} → ${move.toDay} (${move.shortDaysBefore} → ${move.shortDaysAfter})`);
}

console.log("\nworth it:");
for (const standing of insights.worthIt.standings) {
  console.log(
    `  ${standing.label.padEnd(14)} ${moneyPerHour(standing.netHourly).padStart(11)}  ${shifts(standing.shifts).padStart(9)}  ${standing.hours.toFixed(0)}h${standing.thin ? "  (thin)" : ""}`,
  );
}
if (insights.worthIt.best && insights.worthIt.worst) {
  console.log(
    `  gap ${moneyPerHour(insights.worthIt.hourlyGap)}, swapping ${shifts(insights.worthIt.swapShifts)} = ${money(insights.worthIt.swapGain)}`,
  );
}

const r = insights.replay;
console.log(
  `\nreplay: advances ${r.advancesAvoided}/${r.advancesTaken} avoided, ${money(r.feesKept)} of ${money(r.feesPaid)} kept, negative days ${r.negativeDaysBefore} → ${r.negativeDaysAfter}, biggest gap ${money(r.biggestGap)}`,
);
console.log("  series (every 10 days):");
for (const day of r.series.filter((_, i) => i % 10 === 0)) {
  console.log(`    ${day.date}  actual ${money(day.actual).padStart(9)}  buffer ${money(day.buffer).padStart(9)}`);
}

console.log("\nweekday rhythm:");
for (const day of insights.weekdayRhythm) {
  console.log(`  ${day.label}  ${money(day.typical).padStart(6)}  ${"█".repeat(Math.round(day.heat * 20))}`);
}

console.log("\nband (every 5 days):");
for (const point of insights.balanceBand.filter((point) => point.day % 5 === 0)) {
  console.log(
    `  d${String(point.day).padStart(2)} ${point.date}  low ${money(point.low).padStart(8)}  mid ${money(point.mid).padStart(8)}  high ${money(point.high).padStart(8)}`,
  );
}
