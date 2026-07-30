"use client";

import { useInsights } from "@/hooks/use-day-zero";
import { money, ofAShift } from "@/lib/format";
import { useSessionStore } from "@/stores/session";

/**
 * Wants and free cash, differenced in shifts.
 *
 * Bills already get whole-shift accounting. This surface does the same for
 * discretionary cash-out: what's free today, what you've already spent on
 * wants, and what a typical month of wants costs — all in shifts of work.
 */
export function WantsInShifts() {
  const { data } = useInsights();
  const openSheet = useSessionStore((s) => s.openSheet);
  if (!data) return null;

  const { wants, shiftValue } = data;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">Wants in shifts</h2>
        <p className="mt-1 text-sm text-body">
          One shift is worth about {money(shiftValue)}. A want that costs half a
          shift is easier to weigh than a dollar amount alone.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-hairline bg-card px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-mute">
            Free today
          </p>
          <p className="mt-1 text-2xl font-bold text-ink">{money(wants.freeToday)}</p>
          <p className="mt-1 text-sm text-body">{ofAShift(wants.freeTodayShifts)}</p>
        </div>
        <div className="rounded-md border border-hairline bg-card px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-mute">
            Wants today
          </p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {wants.spentToday > 0 ? money(wants.spentToday) : "—"}
          </p>
          <p className="mt-1 text-sm text-body">
            {wants.spentToday > 0
              ? ofAShift(wants.spentTodayShifts)
              : "Nothing logged yet"}
          </p>
        </div>
        <div className="rounded-md border border-hairline bg-card px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-mute">
            Typical month
          </p>
          <p className="mt-1 text-2xl font-bold text-ink">{money(wants.typicalMonth)}</p>
          <p className="mt-1 text-sm text-body">
            {wants.typicalMonth > 0
              ? `${ofAShift(wants.typicalMonthShifts)} of wants`
              : "No cash-out history"}
          </p>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-body">
        {wants.spentToday > 0 && wants.freeToday > 0 ? (
          <>
            After today&apos;s wants you still have{" "}
            <span className="font-semibold text-ink">{money(wants.freeToday)}</span>
            {" — "}
            {ofAShift(wants.freeTodayShifts)} free once bills clear.
          </>
        ) : wants.spentToday > 0 && wants.freeToday <= 0 ? (
          <>
            Today&apos;s wants used up what was free. Next move is a shift or money
            on the way — not another want.
          </>
        ) : wants.freeToday > 0 ? (
          <>
            You have {ofAShift(wants.freeTodayShifts)} free today. Log a want to see
            what it costs against that.
          </>
        ) : (
          <>
            Nothing free once bills clear. Money on the way or a logged shift is the
            next move — not another want.
          </>
        )}
      </p>

      <button
        type="button"
        onClick={() => openSheet("spend")}
        className="text-sm font-semibold text-ink underline decoration-hairline underline-offset-4 transition hover:decoration-ink"
      >
        Log a want or spend
      </button>
    </section>
  );
}
