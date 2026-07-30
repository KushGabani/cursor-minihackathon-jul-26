import "server-only";

import { QueryClient, dehydrate, type DehydratedState } from "@tanstack/react-query";

import { getWorkerBundle } from "@/lib/data/worker-bundle";
import { getDefaultWorkerId, listFeaturedWorkers } from "@/lib/data/workers";
import { computeInsights, type Insights } from "@/lib/engine/insights";
import { EMPTY_OVERLAYS, type SessionOverlays } from "@/lib/engine/types";

import { queryKeys } from "@/lib/query-keys";

export async function getInsights(
  workerId: string,
  overlays: SessionOverlays = EMPTY_OVERLAYS,
): Promise<Insights | null> {
  const bundle = await getWorkerBundle(workerId);
  if (!bundle) return null;
  return computeInsights(bundle, overlays);
}

export async function prefetchHome(workerId?: string): Promise<{
  workerId: string;
  state: DehydratedState;
}> {
  const featured = await listFeaturedWorkers();
  const resolvedId =
    workerId && featured.some((w) => w.workerId === workerId)
      ? workerId
      : workerId && (await getWorkerBundle(workerId))
        ? workerId
        : ((await getDefaultWorkerId()) ?? featured[0]?.workerId ?? "W-0001");

  const queryClient = new QueryClient();

  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: queryKeys.workers,
      queryFn: () => listFeaturedWorkers(),
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.insights(resolvedId, EMPTY_OVERLAYS),
      queryFn: () => getInsights(resolvedId, EMPTY_OVERLAYS),
    }),
  ]);

  return { workerId: resolvedId, state: dehydrate(queryClient) };
}
