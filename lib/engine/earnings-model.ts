/**
 * Weekday-conditional empirical earnings model.
 *
 * A daily earner's income has two shapes at once: whether they work at all on
 * a given weekday, and how much a shift pays when they do. Fitting a curve to
 * either one throws away the thing that matters, so this keeps the raw
 * observations per weekday and lets the simulator bootstrap from them. That
 * captures "Sundays are dead" and "shifts vary wildly" with no assumed shape.
 */

import { SHIFT_VALUE_WINDOW_DAYS } from "../constants";
import { addDaysIso, eachIsoDay, weekdayOfIso } from "../dates";
import type { EarningsModel, WeekdayEarnings } from "./types";
import { median } from "./stats";

export interface EarningRow {
  workDate: string;
  netPay: number;
  paidSameDay: boolean;
}

/**
 * @param rows   Worked days only — one row per shift.
 * @param from   First calendar day of the observation window.
 * @param to     Last calendar day of the observation window (inclusive).
 */
export function buildEarningsModel(
  rows: EarningRow[],
  from: string,
  to: string,
): EarningsModel {
  const byWeekday: WeekdayEarnings[] = Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    observedDays: 0,
    workedDays: 0,
    nets: [],
  }));

  // Count every calendar day in the window, not just the worked ones — the
  // days with no shift are exactly the signal we're trying to keep.
  for (const iso of eachIsoDay(from, to)) {
    byWeekday[weekdayOfIso(iso)].observedDays += 1;
  }

  let sameDayCount = 0;
  let netTotal = 0;

  for (const row of rows) {
    if (row.workDate < from || row.workDate > to) continue;
    const slot = byWeekday[weekdayOfIso(row.workDate)];
    slot.workedDays += 1;
    slot.nets.push(row.netPay);
    if (row.paidSameDay) sameDayCount += 1;
    netTotal += row.netPay;
  }

  const windowStart = addDaysIso(to, -SHIFT_VALUE_WINDOW_DAYS);
  const trailingNets = rows
    .filter((row) => row.workDate > windowStart && row.workDate <= to)
    .map((row) => row.netPay);

  // Fall back to the full history when the trailing month is too thin to have
  // a meaningful median — a worker who took three weeks off still has a shift.
  const shiftValue = trailingNets.length >= 3
    ? median(trailingNets)
    : median(rows.map((row) => row.netPay));

  const calendarDays = byWeekday.reduce((total, slot) => total + slot.observedDays, 0);

  return {
    byWeekday,
    sameDayRate: rows.length > 0 ? sameDayCount / rows.length : 0,
    shiftValue: shiftValue > 0 ? shiftValue : 1,
    meanDailyNet: calendarDays > 0 ? netTotal / calendarDays : 0,
  };
}

/**
 * Folds session-logged shifts into the model so the shift value and the
 * simulated income both react to what the worker just entered.
 */
export function withLoggedShifts(
  model: EarningsModel,
  logged: { date: string; takeHome: number }[],
): EarningsModel {
  if (logged.length === 0) return model;

  const byWeekday = model.byWeekday.map((slot) => ({ ...slot, nets: [...slot.nets] }));
  let netTotal = model.meanDailyNet * byWeekday.reduce((t, s) => t + s.observedDays, 0);

  for (const entry of logged) {
    const slot = byWeekday[weekdayOfIso(entry.date)];
    slot.workedDays += 1;
    slot.nets.push(entry.takeHome);
    netTotal += entry.takeHome;
  }

  const calendarDays = byWeekday.reduce((total, slot) => total + slot.observedDays, 0);
  const allNets = byWeekday.flatMap((slot) => slot.nets);

  return {
    ...model,
    byWeekday,
    shiftValue: median(allNets) || model.shiftValue,
    meanDailyNet: calendarDays > 0 ? netTotal / calendarDays : model.meanDailyNet,
  };
}

/** Expected dollars earned on each weekday — drives calendar heat and the collision bars. */
export function weekdayExpectedEarnings(model: EarningsModel): number[] {
  return model.byWeekday.map((slot) => {
    if (slot.observedDays === 0 || slot.workedDays === 0) return 0;
    const averageNet = slot.nets.reduce((total, net) => total + net, 0) / slot.nets.length;
    return (slot.workedDays / slot.observedDays) * averageNet;
  });
}
