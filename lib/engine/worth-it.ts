/**
 * Worth it — compare employers, not shift types.
 *
 * Checked against the seed data before building this: the gap between a
 * worker's best and worst *shift type* is about $1.52/hr at the median, which
 * is noise. The gap across *employers* is real. So this ranks who pays, not
 * when.
 *
 * Hours are required to state an hourly rate. A row without hours is excluded
 * rather than back-filled — inventing an hourly wage is the one thing this
 * product refuses to do.
 */

import type { EmployerRecord } from "./types";

/**
 * Below this, one lucky shift decides the ranking. Workers in this data pick
 * up a lot of one-off gigs, and a single $20.38/hr evening is not evidence
 * that an employer pays better than the one they've worked forty times.
 */
const MIN_SHIFTS_FOR_RANKING = 4;

export interface EmployerStanding {
  employerId: string;
  label: string;
  shifts: number;
  hours: number;
  net: number;
  tips: number;
  netHourly: number;
  /** True when there aren't enough shifts to rank this employer fairly. */
  thin: boolean;
}

export interface WorthItResult {
  standings: EmployerStanding[];
  best: EmployerStanding | null;
  worst: EmployerStanding | null;
  /** Dollars more per hour the best employer pays over the worst. */
  hourlyGap: number;
  /** What swapping the worst employer's shifts to the best would have paid. */
  swapShifts: number;
  swapGain: number;
}

export function rankEmployers(records: EmployerRecord[]): WorthItResult {
  const standings: EmployerStanding[] = records
    .filter((record) => record.hours > 0)
    .map((record) => ({
      employerId: record.employerId,
      label: employerLabel(record.employerId),
      shifts: record.shifts,
      hours: record.hours,
      net: record.net,
      tips: record.tips,
      netHourly: record.net / record.hours,
      thin: record.shifts < MIN_SHIFTS_FOR_RANKING,
    }))
    .sort((a, b) => b.netHourly - a.netHourly);

  const rankable = standings.filter((standing) => !standing.thin);

  // Fall back to the full list only when nobody clears the shift floor, so a
  // brand-new worker still sees something rather than an empty panel.
  const pool = rankable.length >= 2 ? rankable : standings;

  const best = pool[0] ?? null;
  const worst = pool.length >= 2 ? pool[pool.length - 1] : null;

  const hourlyGap = best && worst ? best.netHourly - worst.netHourly : 0;
  const swapShifts = worst?.shifts ?? 0;
  const averageHoursPerShift = worst && worst.shifts > 0 ? worst.hours / worst.shifts : 0;

  return {
    standings,
    best,
    worst,
    hourlyGap,
    swapShifts,
    swapGain: hourlyGap * averageHoursPerShift * swapShifts,
  };
}

/** `EMP-018` → `Employer 018`. The seed data ships ids, not trading names. */
export function employerLabel(employerId: string): string {
  const digits = employerId.replace(/\D/g, "");
  return digits ? `Employer ${digits}` : employerId;
}
