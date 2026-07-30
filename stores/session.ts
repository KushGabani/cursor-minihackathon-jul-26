"use client";

import { create } from "zustand";

import type { LoggedEarning, LoggedSpend, SessionOverlays } from "@/lib/engine/types";
import { EMPTY_OVERLAYS } from "@/lib/engine/types";

export type SheetKind = "earn" | "spend" | null;

interface SessionState {
  workerId: string;
  overlays: SessionOverlays;
  sheet: SheetKind;
  replayOn: boolean;
  dismissedTetrisIds: string[];
  setWorkerId: (workerId: string) => void;
  openSheet: (sheet: Exclude<SheetKind, null>) => void;
  closeSheet: () => void;
  setReplayOn: (on: boolean) => void;
  logEarning: (entry: LoggedEarning) => void;
  logSpend: (entry: LoggedSpend) => void;
  moveBill: (obligationId: string, dueDay: number) => void;
  landWage: (wageId: string) => void;
  dismissTetris: (obligationId: string) => void;
  resetOverlays: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  workerId: "",
  overlays: EMPTY_OVERLAYS,
  sheet: null,
  replayOn: false,
  dismissedTetrisIds: [],
  setWorkerId: (workerId) =>
    set({
      workerId,
      overlays: EMPTY_OVERLAYS,
      dismissedTetrisIds: [],
      replayOn: false,
      sheet: null,
    }),
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),
  setReplayOn: (replayOn) => set({ replayOn }),
  logEarning: (entry) =>
    set((state) => ({
      overlays: { ...state.overlays, earnings: [...state.overlays.earnings, entry] },
    })),
  logSpend: (entry) =>
    set((state) => ({
      overlays: { ...state.overlays, spends: [...state.overlays.spends, entry] },
    })),
  moveBill: (obligationId, dueDay) =>
    set((state) => ({
      overlays: {
        ...state.overlays,
        movedBills: { ...state.overlays.movedBills, [obligationId]: dueDay },
      },
      dismissedTetrisIds: state.dismissedTetrisIds.filter((id) => id !== obligationId),
    })),
  landWage: (wageId) =>
    set((state) => ({
      overlays: {
        ...state.overlays,
        landedWageIds: state.overlays.landedWageIds.includes(wageId)
          ? state.overlays.landedWageIds
          : [...state.overlays.landedWageIds, wageId],
      },
    })),
  dismissTetris: (obligationId) =>
    set((state) => ({
      dismissedTetrisIds: state.dismissedTetrisIds.includes(obligationId)
        ? state.dismissedTetrisIds
        : [...state.dismissedTetrisIds, obligationId],
    })),
  resetOverlays: () => set({ overlays: EMPTY_OVERLAYS, dismissedTetrisIds: [] }),
}));
