"use client";

import { Bar } from "@/components/dither-kit/bar";
import { BarChart } from "@/components/dither-kit/bar-chart";
import { Grid } from "@/components/dither-kit/grid";
import { XAxis } from "@/components/dither-kit/x-axis";
import { YAxis } from "@/components/dither-kit/y-axis";
import { useCalendarBills } from "@/hooks/use-day-zero";
import { money } from "@/lib/format";

export function WeekdayCollision() {
  const { weekdayRhythm, billsByDayOfMonth } = useCalendarBills();
  if (weekdayRhythm.length === 0) return null;

  const rhythm = weekdayRhythm.map((day) => ({
    label: day.label,
    typical: day.typical,
  }));

  const earlyBills = billsByDayOfMonth.slice(0, 10).map((day) => ({
    label: String(day.day),
    amount: Math.round(day.amount),
  }));

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">When money comes vs when bills hit</h2>
        <p className="mt-1 text-sm text-body">
          Weekly rhythm on the left. Early-month bill load on the right.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-md border border-hairline bg-card p-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-mute">
            Typical by weekday
          </p>
          <div className="h-44">
            <BarChart
              data={rhythm}
              config={{ typical: { label: "Typical", color: "blue" } }}
              margins={{ top: 4, right: 4, bottom: 22, left: 36 }}
              bloom="off"
            >
              <Grid horizontal />
              <XAxis dataKey="label" />
              <YAxis tickFormatter={(value) => money(value)} />
              <Bar dataKey="typical" />
            </BarChart>
          </div>
        </div>
        <div className="rounded-md border border-hairline bg-card p-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-mute">
            Bills on days 1–10
          </p>
          <div className="h-44">
            <BarChart
              data={earlyBills}
              config={{ amount: { label: "Bills", color: "purple" } }}
              margins={{ top: 4, right: 4, bottom: 22, left: 36 }}
              bloom="off"
            >
              <Grid horizontal />
              <XAxis dataKey="label" />
              <YAxis tickFormatter={(value) => money(value)} />
              <Bar dataKey="amount" />
            </BarChart>
          </div>
        </div>
      </div>
    </section>
  );
}
