"use client";

import { BillsInShifts } from "@/components/day-zero/bills-in-shifts";
import { HeaderWorkerPicker } from "@/components/day-zero/header-worker-picker";
import { LogEarningsSheet } from "@/components/day-zero/log-earnings-sheet";
import { LogSpendSheet } from "@/components/day-zero/log-spend-sheet";
import { MoneyOnTheWay } from "@/components/day-zero/money-on-the-way";
import { MonthCalendarSection } from "@/components/day-zero/month-calendar-section";
import { ReplaySection } from "@/components/day-zero/replay-section";
import { SafeToSpendHero } from "@/components/day-zero/safe-to-spend-hero";
import { SmoothingStatus } from "@/components/day-zero/smoothing-status";
import { WantsInShifts } from "@/components/day-zero/wants-in-shifts";
import { WeekdayCollision } from "@/components/day-zero/weekday-collision";
import { WorthIt } from "@/components/day-zero/worth-it";
import { AppStateProvider, useInsights } from "@/hooks/use-day-zero";
import type { Insights } from "@/lib/engine/insights";
import { weekdayAndOrdinal } from "@/lib/format";

function DayZeroBody() {
  const { data } = useInsights();

  if (!data) {
    return (
      <>
        <HeaderWorkerPicker />
        <main className="mx-auto max-w-5xl flex-1 px-4 py-8">
          <p className="text-body">Loading this worker&apos;s month…</p>
        </main>
      </>
    );
  }

  return (
    <>
      <HeaderWorkerPicker />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-8 sm:px-6 sm:py-10">
        <p className="text-sm text-mute">Today is {weekdayAndOrdinal(data.today)}</p>
        <SafeToSpendHero />
        <MoneyOnTheWay />
        <WantsInShifts />
        <SmoothingStatus />
        <MonthCalendarSection />
        <WeekdayCollision />
        <BillsInShifts />
        <WorthIt />
        <ReplaySection />
      </main>
      <LogEarningsSheet />
      <LogSpendSheet />
    </>
  );
}

export function DayZeroApp({
  workerId,
  initialInsights,
}: {
  workerId: string;
  initialInsights: Insights | null;
}) {
  return (
    <AppStateProvider workerId={workerId} initialInsights={initialInsights}>
      <DayZeroBody />
    </AppStateProvider>
  );
}
