import { NextResponse } from "next/server";

import { listFeaturedWorkers } from "@/lib/data/workers";

export async function GET() {
  const workers = await listFeaturedWorkers();
  return NextResponse.json(workers);
}
