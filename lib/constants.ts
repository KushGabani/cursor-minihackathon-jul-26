/**
 * Fixed points the whole app agrees on.
 *
 * The dataset is a frozen snapshot (earnings Apr 1 – Jun 30 2026), so "today"
 * has to be pinned rather than read off the wall clock — otherwise every
 * number on screen drifts into a future the data knows nothing about.
 */

/** The day the app treats as today. History ends here; the horizon starts here. */
export const APP_TODAY = "2026-06-26";

/** First day of usable history in the seed data. */
export const HISTORY_START = "2026-04-01";

/** How far ahead Safe to Spend and Day Zero look. */
export const HORIZON_DAYS = 30;

/** Paths per Monte Carlo pass. */
export const MC_PATHS = 2000;

/**
 * Shortfall tolerance behind Safe to Spend. Internal only — this number is
 * never rendered, in any form, on any screen.
 */
export const RISK_QUANTILE = 0.1;

/** Where the daily "salary" sits inside the worker's own daily net. */
export const SALARY_QUANTILE = 0.25;

/**
 * Days between working a shift and the money landing when it isn't paid
 * same-day. The advances data shows nearly all gaps closing inside 72 hours,
 * so three days is the gap the product is actually built to bridge.
 */
export const SETTLEMENT_LAG_DAYS = 3;

/** Trailing window used for the shift value (median net over worked days). */
export const SHIFT_VALUE_WINDOW_DAYS = 30;

/** Due days Bill Tetris is allowed to search — every month has these. */
export const MOVABLE_DUE_DAY_MIN = 1;
export const MOVABLE_DUE_DAY_MAX = 28;
