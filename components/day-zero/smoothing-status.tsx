"use client";

import { useInsights } from "@/hooks/use-day-zero";
import { days, money } from "@/lib/format";

export function SmoothingStatus() {
  const { data } = useInsights();
  if (!data) return null;

  const { smoothing } = data;

  return (
    <section className="rounded-md border border-hairline bg-card px-4 py-4 sm:px-5">
      <h2 className="text-lg font-bold text-ink">Your daily pay</h2>
      {smoothing.underwater ? (
        <p className="mt-2 text-sm leading-relaxed text-body">
          Bills alone outrun a typical day&apos;s pay right now. Moving due dates
          and logging shifts matter more than a buffer until income catches up.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-body">
            Pay yourself <span className="font-semibold text-ink">{money(smoothing.dailySalary)}</span>{" "}
            a day from your own good days. Surplus stays in a buffer — no lender, no fee.
          </p>
          <div className="mt-4 flex flex-wrap gap-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-mute">Buffer</p>
              <p className="text-2xl font-bold text-ink">{money(smoothing.buffer)}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-mute">Covers</p>
              <p className="text-2xl font-bold text-ink">{days(smoothing.coversDays)}</p>
            </div>
            {smoothing.earnedToday > 0 ? (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-mute">Today</p>
                <p className="text-2xl font-bold text-ink">
                  {smoothing.todaySurplus >= 0 ? "+" : ""}
                  {money(smoothing.todaySurplus)}
                </p>
              </div>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
