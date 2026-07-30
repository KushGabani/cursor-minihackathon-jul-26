/**
 * Bill Tetris — move the calendar to fit the money.
 *
 * Everything else in this app moves money to fit the calendar. This searches
 * the other direction: for every obligation whose due date is negotiable
 * (`autopay = false`), score all 28 candidate due days by re-running the
 * simulator, and keep the placement where the worker lands short on the fewest
 * days. Greedy, one obligation at a time, improvements only.
 *
 * The search optimises a simulated shortfall count. The UI it feeds never says
 * so — it reports days short and dollars in fees, which are countable.
 */

import { MOVABLE_DUE_DAY_MAX, MOVABLE_DUE_DAY_MIN } from "../constants";
import { nextDueDate } from "../dates";
import { isMovable } from "./bills";
import { countShortfallDays, type SimulationInput } from "./monte-carlo";
import type { Obligation } from "./types";

/** Fewer paths than the headline sim: this runs 28 × N times, and the
 *  objective only needs to rank candidates, not price them to the dollar. */
const SEARCH_PATHS = 400;

export interface TetrisMove {
  obligationId: string;
  obligationName: string;
  category: string;
  amount: number;
  fromDay: number;
  toDay: number;
  /** Days short before this move, in a typical month. */
  shortDaysBefore: number;
  /** Days short after it. */
  shortDaysAfter: number;
}

export interface TetrisResult {
  /** The single move worth suggesting right now, or null when nothing helps. */
  suggestion: TetrisMove | null;
  /** Every improving move found, best first — used for the "already moved" tally. */
  moves: TetrisMove[];
  baselineShortDays: number;
  /** Dollars of advance fees a year this plan would stop paying. */
  feesAvoidedPerYear: number;
  /** Obligations the engine is allowed to touch. */
  movableCount: number;
}

export interface TetrisInput extends Omit<SimulationInput, "paths"> {
  /** Average fee this worker pays per advance — turns days short into dollars. */
  averageAdvanceFee: number;
}

export function searchDueDates(input: TetrisInput): TetrisResult {
  const movable = input.obligations.filter(isMovable);

  const baseline = countShortfallDays({ ...input, paths: SEARCH_PATHS });

  if (movable.length === 0) {
    return {
      suggestion: null,
      moves: [],
      baselineShortDays: round1(baseline),
      feesAvoidedPerYear: 0,
      movableCount: 0,
    };
  }

  let current = input.obligations;
  let currentScore = baseline;
  const moves: TetrisMove[] = [];

  // Greedy: each round finds the single best remaining relocation, applies it,
  // and re-scores from there. Stops as soon as no move improves the month.
  const alreadyMoved = new Set<string>();

  for (let round = 0; round < movable.length; round++) {
    let best: { move: TetrisMove; obligations: Obligation[]; score: number } | null = null;

    for (const obligation of movable) {
      if (alreadyMoved.has(obligation.id)) continue;

      for (let day = MOVABLE_DUE_DAY_MIN; day <= MOVABLE_DUE_DAY_MAX; day++) {
        if (day === obligation.dueDay) continue;

        const candidate = current.map((o) =>
          o.id === obligation.id ? { ...o, dueDay: day } : o,
        );
        const score = countShortfallDays({
          ...input,
          obligations: candidate,
          paths: SEARCH_PATHS,
        });

        if (score < (best?.score ?? currentScore) - 0.01) {
          best = {
            score,
            obligations: candidate,
            move: {
              obligationId: obligation.id,
              obligationName: obligation.name,
              category: obligation.category,
              amount: obligation.amount,
              fromDay: obligation.dueDay,
              toDay: day,
              shortDaysBefore: round1(currentScore),
              shortDaysAfter: round1(score),
            },
          };
        }
      }
    }

    if (!best) break;

    moves.push(best.move);
    alreadyMoved.add(best.move.obligationId);
    current = best.obligations;
    currentScore = best.score;
  }

  const daysSaved = Math.max(0, baseline - currentScore);

  return {
    suggestion: moves[0] ?? null,
    moves,
    baselineShortDays: round1(baseline),
    // Each day short is a day this worker has historically reached for an
    // advance, so their own average fee prices the year.
    feesAvoidedPerYear: Math.round(daysSaved * input.averageAdvanceFee * 12),
    movableCount: movable.length,
  };
}

/** The date a suggested move would land on, for the calendar animation. */
export function moveTargetDate(today: string, move: TetrisMove): string {
  return nextDueDate(today, move.toDay);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
