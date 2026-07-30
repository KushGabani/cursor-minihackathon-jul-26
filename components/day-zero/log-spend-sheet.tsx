"use client";

import { useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useInsights } from "@/hooks/use-day-zero";
import { dollarsToShifts } from "@/lib/engine/shifts";
import { money, ofAShift } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session";

export function LogSpendSheet() {
  const sheet = useSessionStore((s) => s.sheet);
  const closeSheet = useSessionStore((s) => s.closeSheet);
  const logSpend = useSessionStore((s) => s.logSpend);
  const { data } = useInsights();
  const formId = useId();
  const [pending, startTransition] = useTransition();

  const [amount, setAmount] = useState("");
  const [obligationId, setObligationId] = useState<string>("none");

  const open = sheet === "spend";
  const unpaid = data?.bills.filter((bill) => !bill.paid) ?? [];
  const shiftValue = data?.shiftValue ?? 0;
  const freeToday = data?.safeToSpend ?? 0;

  const value = Number(amount);
  const validAmount = Number.isFinite(value) && value > 0;
  const isWant = obligationId === "none";
  const costShifts = validAmount ? dollarsToShifts(value, shiftValue) : 0;
  const leftAfter = validAmount ? freeToday - value : freeToday;
  const leftShifts = dollarsToShifts(Math.max(0, leftAfter), shiftValue);
  const overshoots = validAmount && value > freeToday;

  function reset() {
    setAmount("");
    setObligationId("none");
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!validAmount || !data) return;

    startTransition(() => {
      logSpend({
        id: `spend-${Date.now()}`,
        date: data.today,
        amount: value,
        obligationId: obligationId === "none" ? null : obligationId,
      });
      reset();
      closeSheet();
    });
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeSheet();
      }}
    >
      <SheetContent side="right" className="gap-0">
        <SheetHeader>
          <SheetTitle>Log spend</SheetTitle>
          <SheetDescription>
            Cash out of pocket. Untagged is a want — we&apos;ll show what it costs in
            shifts. Attach to a bill when you&apos;re settling one.
          </SheetDescription>
        </SheetHeader>

        <form id={formId} onSubmit={submit} className="flex flex-1 flex-col gap-4 px-4">
          <div className="space-y-2">
            <Label htmlFor={`${formId}-amount`}>Amount</Label>
            <Input
              id={`${formId}-amount`}
              inputMode="decimal"
              placeholder="24.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label>Attach to a bill?</Label>
            <Select value={obligationId} onValueChange={(next) => next && setObligationId(next)}>
              <SelectTrigger className="w-full rounded-md">
                <SelectValue placeholder="Want / cash out" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Want / untagged cash out</SelectItem>
                {unpaid.map((bill) => (
                  <SelectItem key={bill.id} value={bill.id}>
                    {bill.name} · {money(bill.amount)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {validAmount && shiftValue > 0 ? (
            <div
              className={cn(
                "rounded-md border px-3 py-3 text-sm leading-relaxed",
                overshoots
                  ? "border-danger/40 bg-danger-soft text-danger"
                  : "border-hairline bg-surface-soft text-body",
              )}
            >
              {isWant ? (
                <>
                  This want costs{" "}
                  <span className="font-semibold text-ink">{ofAShift(costShifts)}</span>
                  {" "}({money(value)}).
                </>
              ) : (
                <>
                  Paying this bill costs{" "}
                  <span className="font-semibold text-ink">{ofAShift(costShifts)}</span>
                  {" "}({money(value)}).
                </>
              )}{" "}
              {overshoots ? (
                <>
                  That&apos;s more than the {money(freeToday)} free today
                  {freeToday > 0 ? ` (${ofAShift(dollarsToShifts(freeToday, shiftValue))})` : ""}.
                </>
              ) : (
                <>
                  Afterward you&apos;d still have{" "}
                  <span className="font-semibold text-ink">{money(Math.max(0, leftAfter))}</span>
                  {" — "}
                  {ofAShift(leftShifts)} free.
                </>
              )}
            </div>
          ) : (
            <p className="text-sm text-mute">
              Free today: {money(freeToday)}
              {shiftValue > 0 && freeToday > 0
                ? ` · ${ofAShift(dollarsToShifts(freeToday, shiftValue))}`
                : ""}
            </p>
          )}
        </form>

        <SheetFooter>
          <Button type="submit" form={formId} disabled={pending || !amount}>
            Save spend
          </Button>
          <Button type="button" variant="outline" onClick={closeSheet}>
            Cancel
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
