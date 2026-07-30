import { NextResponse } from "next/server";

import { getInsights } from "@/lib/data/insights";
import { EMPTY_OVERLAYS, type SessionOverlays } from "@/lib/engine/types";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    workerId?: string;
    overlays?: SessionOverlays;
  };

  if (!body.workerId) {
    return NextResponse.json({ error: "workerId required" }, { status: 400 });
  }

  const insights = await getInsights(body.workerId, body.overlays ?? EMPTY_OVERLAYS);
  if (!insights) {
    return NextResponse.json({ error: "Worker not found" }, { status: 404 });
  }

  return NextResponse.json(insights);
}
