"use client";

import { Area } from "@/components/dither-kit/area";
import { AreaChart } from "@/components/dither-kit/area-chart";
import { Grid } from "@/components/dither-kit/grid";
import { ReferenceLine } from "@/components/dither-kit/reference-line";
import { XAxis } from "@/components/dither-kit/x-axis";
import { YAxis } from "@/components/dither-kit/y-axis";
import { useInsights, useSafeToSpend } from "@/hooks/use-day-zero";
import { days, money, monthDay, ofAShift, weekdayAndOrdinal } from "@/lib/format";
import { cn } from "@/lib/utils";

export function SafeToSpendHero() {
  const { amount, dayZeroDate, daysUntilDayZero, pocket, isFetching } = useSafeToSpend();
  const { data } = useInsights();

  const band = data?.balanceBand ?? [];
  const tripwires = data?.tripwires ?? [];

  const chartData = band.map((point) => ({
    day: point.day,
    date: point.date,
    label: monthDay(point.date),
    low: Math.round(point.low),
    mid: Math.round(point.mid),
    high: Math.round(point.high),
  }));

  const rentTrip = tripwires.find((t) => /rent/i.test(t.name));

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-mute">
            Safe to spend today
          </p>
          <p
            className={cn(
              "mt-1 text-5xl font-bold tracking-tight text-ink sm:text-6xl",
              isFetching && "opacity-70 transition-opacity",
            )}
          >
            {money(amount)}
          </p>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-body">
            {dayZeroDate && daysUntilDayZero !== null ? (
              <>
                Your money runs out{" "}
                <span className="font-semibold text-ink">{weekdayAndOrdinal(dayZeroDate)}</span>
                {daysUntilDayZero > 0 ? (
                  <> — {days(daysUntilDayZero)} from today.</>
                ) : (
                  <>.</>
                )}
              </>
            ) : (
              <>Your money holds through the next {days(30)}.</>
            )}
          </p>
          <p className="mt-1 text-sm text-mute">
            Pocket {money(pocket)}
            {amount < pocket ? (
              <> — only {money(amount)} is actually free once bills clear.</>
            ) : null}
            {data?.wants.freeTodayShifts ? (
              <> · {ofAShift(data.wants.freeTodayShifts)}</>
            ) : null}
          </p>
        </div>
      </div>

      {chartData.length > 0 ? (
        <div className="rounded-md border border-hairline bg-card p-3 sm:p-4">
          <p className="mb-3 text-[12px] font-bold uppercase tracking-[0.12em] text-mute">
            Next {days(30)}
          </p>
          <div className="h-56 w-full sm:h-64">
            <AreaChart
              data={chartData}
              config={{
                high: { label: "High", color: "purple" },
                mid: { label: "Typical", color: "blue" },
                low: { label: "Low", color: "green" },
              }}
              margins={{ top: 8, right: 12, bottom: 22, left: 44 }}
              bloom="off"
            >
              <Grid horizontal />
              <XAxis
                dataKey="day"
                tickFormatter={(value) => {
                  const point = chartData.find((row) => row.day === Number(value));
                  return point?.label ?? "";
                }}
              />
              <YAxis tickFormatter={(value) => money(value)} />
              <Area dataKey="high" variant="solid" strokeVariant="dashed" />
              <Area dataKey="mid" variant="gradient" />
              <Area dataKey="low" variant="dotted" strokeVariant="dashed" />
              <ReferenceLine y={0} label="Empty" />
            </AreaChart>
          </div>
          {tripwires.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {tripwires.slice(0, 4).map((trip) => (
                <span
                  key={`${trip.obligationId}-${trip.date}`}
                  className="rounded-md bg-danger-soft px-2 py-1 text-xs font-medium text-danger"
                >
                  {trip.name} · {monthDay(trip.date)} · {money(trip.amount)}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
