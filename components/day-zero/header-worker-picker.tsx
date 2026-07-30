"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkers } from "@/hooks/use-day-zero";
import { useSessionStore } from "@/stores/session";

export function HeaderWorkerPicker() {
  const { data: workers = [] } = useWorkers();
  const workerId = useSessionStore((s) => s.workerId);
  const setWorkerId = useSessionStore((s) => s.setWorkerId);
  const openSheet = useSessionStore((s) => s.openSheet);

  const active = workers.find((w) => w.workerId === workerId) ?? workers[0];
  const selectValue = workerId || active?.workerId;

  return (
    <header className="sticky top-0 z-40 border-b border-hairline-soft bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-mute">Day Zero</p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Select
              value={selectValue || undefined}
              onValueChange={(value) => value && setWorkerId(value)}
            >
              <SelectTrigger className="h-auto w-auto max-w-full border-0 bg-transparent p-0 text-lg font-bold text-ink shadow-none focus-visible:ring-0">
                <SelectValue placeholder="Choose a worker">
                  {active ? active.alias : "Choose a worker"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start" className="min-w-[280px]">
                {workers.map((worker) => (
                  <SelectItem key={worker.workerId} value={worker.workerId}>
                    <span className="font-semibold">{worker.alias}</span>
                    <span className="text-mute">
                      {" "}
                      · {worker.occupation} · {worker.city}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {active ? (
              <span className="text-sm text-mute">
                {active.occupation} · {active.city}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => openSheet("earn")}
            className="rounded-md bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-[#dd9001]"
          >
            Log earnings
          </button>
          <button
            type="button"
            onClick={() => openSheet("spend")}
            className="rounded-md border border-hairline bg-card px-3.5 py-2 text-sm font-semibold text-ink transition hover:bg-surface-soft"
          >
            Log spend
          </button>
        </div>
      </div>
    </header>
  );
}
