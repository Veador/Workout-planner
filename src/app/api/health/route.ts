import { NextResponse } from "next/server";

import { isRuntimeDebugEnabled, runtimeDebugLog } from "@/server/diagnostics/runtime-debug";

export const dynamic = "force-dynamic";

export async function GET() {
  runtimeDebugLog("health.basic.start");

  const payload = {
    ok: true,
    service: "fitness-planner",
    timestamp: new Date().toISOString(),
    runtimeDebugEnabled: isRuntimeDebugEnabled,
  };

  runtimeDebugLog("health.basic.success");
  return NextResponse.json(payload, { status: 200 });
}
