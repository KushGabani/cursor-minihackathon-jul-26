"use client";

import { createContext, useContext, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import type { WorkerSummary } from "@/lib/data/types";
import type { Insights } from "@/lib/engine/insights";
import { EMPTY_OVERLAYS, type SessionOverlays } from "@/lib/engine/types";
import { queryKeys } from "@/lib/query-keys";
import { useSessionStore } from "@/stores/session";

const WorkerIdContext = createContext<string>("");
const InitialInsightsContext = createContext<Insights | null>(null);

export function AppStateProvider({
  workerId,
  initialInsights,
  children,
}: {
  workerId: string;
  initialInsights: Insights | null;
  children: React.ReactNode;
}) {
  const setWorkerId = useSessionStore((s) => s.setWorkerId);

  useEffect(() => {
    setWorkerId(workerId);
  }, [workerId, setWorkerId]);

  return (
    <WorkerIdContext.Provider value={workerId}>
      <InitialInsightsContext.Provider value={initialInsights}>
        {children}
      </InitialInsightsContext.Provider>
    </WorkerIdContext.Provider>
  );
}

function useActiveWorkerId() {
  const fromServer = useContext(WorkerIdContext);
  const fromStore = useSessionStore((s) => s.workerId);
  return fromStore || fromServer;
}

async function fetchWorkers(): Promise<WorkerSummary[]> {
  const response = await fetch("/api/workers");
  if (!response.ok) throw new Error("Failed to load workers");
  return response.json();
}

async function fetchInsights(workerId: string, overlays: SessionOverlays): Promise<Insights> {
  const response = await fetch("/api/insights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workerId, overlays }),
  });
  if (!response.ok) throw new Error("Failed to load insights");
  return response.json();
}

export function useWorkers() {
  return useQuery({
    queryKey: queryKeys.workers,
    queryFn: fetchWorkers,
  });
}

export function useInsights() {
  const workerId = useActiveWorkerId();
  const overlays = useSessionStore((s) => s.overlays);
  const initial = useContext(InitialInsightsContext);
  const serverWorkerId = useContext(WorkerIdContext);

  const overlaysEmpty =
    overlays.earnings.length === 0 &&
    overlays.spends.length === 0 &&
    overlays.landedWageIds.length === 0 &&
    Object.keys(overlays.movedBills).length === 0;

  const canUseInitial =
    Boolean(initial) && workerId === serverWorkerId && overlaysEmpty;

  return useQuery({
    queryKey: queryKeys.insights(workerId || "__none__", overlays),
    queryFn: () => fetchInsights(workerId, overlays),
    enabled: Boolean(workerId),
    initialData: canUseInitial ? (initial ?? undefined) : undefined,
    placeholderData: (previous) => previous,
  });
}

export function useSafeToSpend() {
  const { data, isFetching, isPending } = useInsights();
  return {
    amount: data?.safeToSpend ?? 0,
    dayZeroDate: data?.dayZeroDate ?? null,
    daysUntilDayZero: data?.daysUntilDayZero ?? null,
    pocket: data?.pocket ?? 0,
    onTheWay: data?.onTheWay ?? 0,
    isFetching,
    isPending,
  };
}

export function useBillTetrisSuggestion() {
  const { data } = useInsights();
  const dismissed = useSessionStore((s) => s.dismissedTetrisIds);
  const moveBill = useSessionStore((s) => s.moveBill);
  const dismissTetris = useSessionStore((s) => s.dismissTetris);

  const suggestion = data?.tetris.suggestion;
  const visible =
    suggestion && !dismissed.includes(suggestion.obligationId) ? suggestion : null;

  return {
    suggestion: visible,
    feesAvoidedPerYear: data?.tetris.feesAvoidedPerYear ?? 0,
    baselineShortDays: data?.tetris.baselineShortDays ?? 0,
    accept: () => {
      if (!visible) return;
      moveBill(visible.obligationId, visible.toDay);
    },
    dismiss: () => {
      if (!visible) return;
      dismissTetris(visible.obligationId);
    },
  };
}

export function useReplay() {
  const { data } = useInsights();
  const replayOn = useSessionStore((s) => s.replayOn);
  const setReplayOn = useSessionStore((s) => s.setReplayOn);

  return {
    on: replayOn,
    setOn: setReplayOn,
    result: data?.replay ?? null,
  };
}

export function useCalendarBills() {
  const { data } = useInsights();
  return {
    today: data?.today ?? null,
    bills: data?.bills ?? [],
    weekdayRhythm: data?.weekdayRhythm ?? [],
    billsByDayOfMonth: data?.billsByDayOfMonth ?? [],
  };
}

export { EMPTY_OVERLAYS };
