"use client";

import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { useBillTetrisSuggestion, useCalendarBills, useInsights } from "@/hooks/use-day-zero";
import {
  billsToEvents,
  eventsOnDate,
  heatForDate,
  isoToDate,
  isSameMonth,
  monthCells,
  monthLabel,
  shiftMonth,
} from "@/lib/calendar/month";
import { money, ordinal } from "@/lib/format";
import { cn } from "@/lib/utils";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MonthCalendarSection() {
  const { today, bills, weekdayRhythm } = useCalendarBills();
  const { data } = useInsights();
  const { suggestion, accept, dismiss, feesAvoidedPerYear } = useBillTetrisSuggestion();

  const anchor = today ? isoToDate(today) : new Date();
  const [month, setMonth] = useState(() => new Date(anchor.getFullYear(), anchor.getMonth(), 1));

  const events = useMemo(() => billsToEvents(bills), [bills]);
  const cells = useMemo(() => monthCells(month), [month]);

  const highlightId = suggestion?.obligationId;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Month</h2>
          <p className="mt-1 text-sm text-body">
            Darker days are when you usually earn. Bills sit on their due dates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
            Prev
          </Button>
          <span className="min-w-[9rem] text-center text-sm font-semibold text-ink">
            {monthLabel(month)}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
            Next
          </Button>
        </div>
      </div>

      {suggestion ? (
        <div className="rounded-md border border-primary/40 bg-[#fff8e8] px-4 py-3">
          <p className="text-sm leading-relaxed text-ink">
            Move <span className="font-semibold">{suggestion.obligationName}</span> from the{" "}
            {ordinal(suggestion.fromDay)} to the {ordinal(suggestion.toDay)}. That drops short days
            from {suggestion.shortDaysBefore} to {suggestion.shortDaysAfter}
            {feesAvoidedPerYear > 0 ? (
              <>
                {" "}
                — about {money(feesAvoidedPerYear)} a year in advance fees you wouldn&apos;t pay.
              </>
            ) : null}
            .
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={accept}>
              Move it
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={dismiss}>
              Not now
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                const script = `Hi, I'd like to change my ${suggestion.obligationName} due date from the ${ordinal(suggestion.fromDay)} to the ${ordinal(suggestion.toDay)}. My account is under ${data?.profile.alias ?? "my name"}.`;
                void navigator.clipboard.writeText(script);
              }}
            >
              Copy call script
            </Button>
          </div>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-md border border-hairline bg-card">
        <div className="grid grid-cols-7 border-b border-hairline-soft bg-surface-doc">
          {DAY_NAMES.map((name) => (
            <div
              key={name}
              className="px-1 py-2 text-center text-[11px] font-bold uppercase tracking-wide text-mute"
            >
              {name}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((date) => {
            const inMonth = isSameMonth(date, month);
            const heat = heatForDate(date, weekdayRhythm);
            const dayEvents = eventsOnDate(events, date);
            const isToday =
              today !== null &&
              date.toISOString().slice(0, 10) === today;

            return (
              <div
                key={date.toISOString()}
                className={cn(
                  "min-h-[5.5rem] border-b border-r border-hairline-soft p-1.5 last:border-r-0",
                  !inMonth && "bg-surface-soft/40 text-ash",
                )}
                style={
                  inMonth
                    ? {
                        backgroundColor: `color-mix(in srgb, #2c8c66 ${Math.round(heat * 28)}%, #ffffff)`,
                      }
                    : undefined
                }
              >
                <div
                  className={cn(
                    "mb-1 flex size-6 items-center justify-center rounded-md text-xs font-semibold",
                    isToday && "bg-ink text-white",
                  )}
                >
                  {date.getDate()}
                </div>
                <div className="space-y-1">
                  {dayEvents.map((event) => (
                    <div
                      key={event.id}
                      className={cn(
                        "truncate rounded-[4px] border px-1 py-0.5 text-[10px] font-semibold leading-tight transition-all",
                        event.id === highlightId
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-ink/15 bg-white/90 text-ink",
                      )}
                    >
                      {event.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
