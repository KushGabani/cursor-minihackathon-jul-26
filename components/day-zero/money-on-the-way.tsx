"use client";

import { Button } from "@/components/ui/button";
import { useInsights } from "@/hooks/use-day-zero";
import { money, payMethodLabel, shortDayAndOrdinal } from "@/lib/format";
import { useSessionStore } from "@/stores/session";

export function MoneyOnTheWay() {
  const { data } = useInsights();
  const landWage = useSessionStore((s) => s.landWage);

  if (!data) return null;

  const { pocket, onTheWay, pendingWages, safeToSpend } = data;
  const shortButIncoming = safeToSpend <= 0 && onTheWay > 0;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">Money on the way</h2>
        <p className="mt-1 text-sm text-body">
          {money(pocket)} in pocket · {money(onTheWay)} still landing
        </p>
      </div>

      {shortButIncoming ? (
        <div className="rounded-md border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-ink">
          You&apos;re short today — not broke. {money(onTheWay)} is already earned and
          landing over the next few days.
        </div>
      ) : null}

      {pendingWages.length === 0 ? (
        <p className="text-sm text-mute">Nothing pending. Log a shift that pays later to see it here.</p>
      ) : (
        <ul className="divide-y divide-hairline-soft rounded-md border border-hairline bg-card">
          {pendingWages.map((wage) => (
            <li key={wage.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{money(wage.amount)}</p>
                <p className="text-sm text-mute">
                  {shortDayAndOrdinal(wage.date)} · {payMethodLabel(wage.payMethod)}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => landWage(wage.id)}>
                Mark landed
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
