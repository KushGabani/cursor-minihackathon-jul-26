"use client";

import { Progress } from "@/components/ui/progress";
import { useInsights } from "@/hooks/use-day-zero";
import { money, ordinal, shifts } from "@/lib/format";
import { cn } from "@/lib/utils";

export function BillsInShifts() {
  const { data } = useInsights();
  if (!data) return null;

  const { bills, shiftValue } = data;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">Bills in shifts</h2>
        <p className="mt-1 text-sm text-body">
          One shift is worth about {money(shiftValue)}. Bank toward the earliest bill first.
        </p>
      </div>

      <ul className="space-y-3">
        {bills.map((bill) => {
          const pct =
            bill.shiftsTotal > 0 ? Math.round((bill.shiftsBanked / bill.shiftsTotal) * 100) : 0;
          return (
            <li
              key={bill.id}
              className={cn(
                "rounded-md border border-hairline bg-card px-4 py-3",
                bill.paid && "opacity-60",
              )}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{bill.name}</p>
                  <p className="text-sm text-mute">
                    {money(bill.amount)} · due the {ordinal(bill.dueDay)}
                    {bill.movable ? " · movable" : ""}
                  </p>
                </div>
                <p className="text-sm font-semibold text-ink">
                  {bill.paid
                    ? "Paid"
                    : `${shifts(bill.shiftsBanked)} of ${shifts(bill.shiftsTotal)} banked`}
                </p>
              </div>
              {!bill.paid ? (
                <Progress value={pct} className="mt-3 h-2" />
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
