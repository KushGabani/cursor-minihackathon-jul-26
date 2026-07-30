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
import { money } from "@/lib/format";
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

  function reset() {
    setAmount("");
    setObligationId("none");
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || !data) return;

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
            Cash out of pocket. Optionally attach it to a bill — no category tracking.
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
            <Select value={obligationId} onValueChange={(value) => value && setObligationId(value)}>
              <SelectTrigger className="w-full rounded-md">
                <SelectValue placeholder="Untagged cash out" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Untagged cash out</SelectItem>
                {unpaid.map((bill) => (
                  <SelectItem key={bill.id} value={bill.id}>
                    {bill.name} · {money(bill.amount)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
