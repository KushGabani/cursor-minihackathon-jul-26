import { HydrationBoundary } from "@tanstack/react-query";

import { DayZeroApp } from "@/components/day-zero/day-zero-app";
import { getInsights, prefetchHome } from "@/lib/data/insights";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ worker?: string }>;
}) {
  const params = await searchParams;
  const { workerId, state } = await prefetchHome(params.worker);
  const initialInsights = await getInsights(workerId);

  return (
    <HydrationBoundary state={state}>
      <DayZeroApp workerId={workerId} initialInsights={initialInsights} />
    </HydrationBoundary>
  );
}
