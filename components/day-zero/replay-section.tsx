"use client";

import { Area } from "@/components/dither-kit/area";
import { AreaChart } from "@/components/dither-kit/area-chart";
import { Grid } from "@/components/dither-kit/grid";
import { ReferenceLine } from "@/components/dither-kit/reference-line";
import { XAxis } from "@/components/dither-kit/x-axis";
import { YAxis } from "@/components/dither-kit/y-axis";
import { Switch } from "@/components/ui/switch";
import { useReplay } from "@/hooks/use-day-zero";
import { days, money, monthDay } from "@/lib/format";
import { Label } from "@/components/ui/label";

export function ReplaySection() {
  const { on, setOn, result } = useReplay();
  if (!result) return null;

  const series = result.series.filter((_, index) => index % 2 === 0).map((day) => ({
    date: day.date,
    label: monthDay(day.date),
    actual: Math.round(day.actual),
    buffer: Math.round(day.buffer),
  }));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-ink">The Replay</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-body">
            Your April–June history, re-run with daily pay switched on. Same money — different
            days.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="replay-toggle" checked={on} onCheckedChange={setOn} />
          <Label htmlFor="replay-toggle" className="text-sm font-semibold text-ink">
            {on ? "Buffer on" : "As it happened"}
          </Label>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="Advances avoided"
          value={`${result.advancesAvoided} of ${result.advancesTaken}`}
        />
        <Stat label="Fees you'd have kept" value={money(result.feesKept)} />
        <Stat
          label="Negative days"
          value={`${result.negativeDaysBefore} → ${result.negativeDaysAfter}`}
        />
      </div>

      <div className="h-56 rounded-md border border-hairline bg-card p-3 sm:h-64 sm:p-4">
        <AreaChart
          data={series}
          config={{
            actual: { label: "Actual", color: "purple" },
            buffer: { label: "Buffer", color: "green" },
          }}
          margins={{ top: 8, right: 12, bottom: 22, left: 44 }}
          bloom="off"
          replayToken={on ? 1 : 0}
        >
          <Grid horizontal />
          <XAxis
            tickFormatter={(_, index) => series[index]?.label ?? ""}
            maxTicks={6}
          />
          <YAxis tickFormatter={(value) => money(value)} />
          <ReferenceLine y={0} />
          <Area dataKey="actual" variant={on ? "solid" : "gradient"} />
          {on ? <Area dataKey="buffer" variant="gradient" /> : null}
        </AreaChart>
      </div>

      {result.biggestGap > 0 && on ? (
        <p className="text-sm text-mute">
          Best day the buffer beat the account: {money(result.biggestGap)} ·{" "}
          {days(result.negativeDaysBefore - result.negativeDaysAfter)} fewer underwater.
        </p>
      ) : null}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-hairline bg-card px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-mute">{label}</p>
      <p className="mt-1 text-xl font-bold text-ink">{value}</p>
    </div>
  );
}
