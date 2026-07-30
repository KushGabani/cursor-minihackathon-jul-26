import type { SessionOverlays } from "@/lib/engine/types";

/** Stable fingerprint so overlay-driven query keys stay cache-friendly. */
export function overlaysKey(overlays: SessionOverlays): string {
  return JSON.stringify({
    e: overlays.earnings.map((entry) => [
      entry.id,
      entry.date,
      entry.takeHome,
      entry.paidNow,
      entry.hours,
      entry.tips,
      entry.employerId,
    ]),
    s: overlays.spends.map((entry) => [entry.id, entry.date, entry.amount, entry.obligationId]),
    m: overlays.movedBills,
    l: overlays.landedWageIds.toSorted(),
  });
}

export const queryKeys = {
  workers: ["workers"] as const,
  insights: (workerId: string, overlays: SessionOverlays) =>
    ["insights", workerId, overlaysKey(overlays)] as const,
};
