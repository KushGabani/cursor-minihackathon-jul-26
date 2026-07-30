"use client";

import { Bar } from "@/components/dither-kit/bar";
import { BarChart } from "@/components/dither-kit/bar-chart";
import { Grid } from "@/components/dither-kit/grid";
import { XAxis } from "@/components/dither-kit/x-axis";
import { YAxis } from "@/components/dither-kit/y-axis";
import { useInsights } from "@/hooks/use-day-zero";
import { money, moneyPerHour, shifts } from "@/lib/format";

export function WorthIt() {
  const { data } = useInsights();
  if (!data) return null;

  const { worthIt } = data;
  const rankable = worthIt.standings.filter((s) => !s.thin).slice(0, 6);
  const rows = (rankable.length >= 2 ? rankable : worthIt.standings.slice(0, 6)).map((s) => ({
    label: s.label.replace("Employer ", "#"),
    hourly: Math.round(s.netHourly * 100) / 100,
  }));

  if (rows.length === 0) return null;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">Worth it</h2>
        {worthIt.best && worthIt.worst && worthIt.hourlyGap > 0.5 ? (
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-body">
            {worthIt.best.label} pays you{" "}
            <span className="font-semibold text-ink">{moneyPerHour(worthIt.best.netHourly)}</span>.{" "}
            {worthIt.worst.label} pays{" "}
            <span className="font-semibold text-ink">{moneyPerHour(worthIt.worst.netHourly)}</span>.{" "}
            {shifts(worthIt.swapShifts)} at the better rate is{" "}
            <span className="font-semibold text-ink">+{money(worthIt.swapGain)}</span>.
          </p>
        ) : (
          <p className="mt-1 text-sm text-body">Net pay per hour across the places you work.</p>
        )}
      </div>

      <div className="h-56 rounded-md border border-hairline bg-card p-3 sm:h-64 sm:p-4">
        <BarChart
          data={rows}
          config={{ hourly: { label: "$/hr", color: "orange" } }}
          margins={{ top: 8, right: 8, bottom: 28, left: 40 }}
          bloom="off"
        >
          <Grid horizontal />
          <XAxis dataKey="label" />
          <YAxis tickFormatter={(value) => `$${value.toFixed(0)}`} />
          <Bar dataKey="hourly" />
        </BarChart>
      </div>
    </section>
  );
}
