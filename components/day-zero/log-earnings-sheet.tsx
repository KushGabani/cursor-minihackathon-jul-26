"use client";

import { useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useInsights } from "@/hooks/use-day-zero";
import { useSessionStore } from "@/stores/session";

export function LogEarningsSheet() {
  const sheet = useSessionStore((s) => s.sheet);
  const closeSheet = useSessionStore((s) => s.closeSheet);
  const logEarning = useSessionStore((s) => s.logEarning);
  const { data } = useInsights();
  const formId = useId();
  const [pending, startTransition] = useTransition();

  const [takeHome, setTakeHome] = useState("");
  const [tips, setTips] = useState("");
  const [hours, setHours] = useState("");
  const [paidNow, setPaidNow] = useState(true);

  const open = sheet === "earn";

  function reset() {
    setTakeHome("");
    setTips("");
    setHours("");
    setPaidNow(true);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const amount = Number(takeHome);
    if (!Number.isFinite(amount) || amount <= 0 || !data) return;

    startTransition(() => {
      logEarning({
        id: `earn-${Date.now()}`,
        date: data.today,
        takeHome: amount,
        tips: tips ? Number(tips) : null,
        hours: hours ? Number(hours) : null,
        paidNow,
        employerId: data.profile.primaryEmployerId,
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
          <SheetTitle>Log earnings</SheetTitle>
          <SheetDescription>
            Type what you took home. Hours are optional — only for comparing employers later.
          </SheetDescription>
        </SheetHeader>

        <form id={formId} onSubmit={submit} className="flex flex-1 flex-col gap-4 px-4">
          <div className="space-y-2">
            <Label htmlFor={`${formId}-take-home`}>Take-home</Label>
            <Input
              id={`${formId}-take-home`}
              inputMode="decimal"
              placeholder="142.50"
              value={takeHome}
              onChange={(e) => setTakeHome(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-tips`}>Tips (optional)</Label>
              <Input
                id={`${formId}-tips`}
                inputMode="decimal"
                placeholder="Already in take-home?"
                value={tips}
                onChange={(e) => setTips(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-hours`}>Hours (optional)</Label>
              <Input
                id={`${formId}-hours`}
                inputMode="decimal"
                placeholder="7.5"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>When does it land?</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaidNow(true)}
                className={`rounded-md border px-3 py-2 text-sm font-semibold ${
                  paidNow
                    ? "border-ink bg-ink text-white"
                    : "border-hairline bg-card text-ink hover:bg-surface-soft"
                }`}
              >
                Got it now
              </button>
              <button
                type="button"
                onClick={() => setPaidNow(false)}
                className={`rounded-md border px-3 py-2 text-sm font-semibold ${
                  !paidNow
                    ? "border-ink bg-ink text-white"
                    : "border-hairline bg-card text-ink hover:bg-surface-soft"
                }`}
              >
                Coming later
              </button>
            </div>
          </div>
        </form>

        <SheetFooter>
          <Button type="submit" form={formId} disabled={pending || !takeHome}>
            Save shift
          </Button>
          <Button type="button" variant="outline" onClick={closeSheet}>
            Cancel
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
