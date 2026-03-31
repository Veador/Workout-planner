import { NextResponse } from "next/server";

import { prisma } from "@/server/db/prisma";
import { runtimeDebugLog, serializeRuntimeDebugError } from "@/server/diagnostics/runtime-debug";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  runtimeDebugLog("health.db.start");

  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    const durationMs = Date.now() - startedAt;

    runtimeDebugLog("health.db.success", { durationMs });

    return NextResponse.json(
      {
        ok: true,
        service: "fitness-planner",
        checks: {
          database: "ok",
        },
        durationMs,
      },
      { status: 200 },
    );
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const serializedError = serializeRuntimeDebugError(error);

    runtimeDebugLog("health.db.error", {
      durationMs,
      error: serializedError,
    });

    return NextResponse.json(
      {
        ok: false,
        service: "fitness-planner",
        checks: {
          database: "error",
        },
        errorCode: "db_check_failed",
        error: {
          name: serializedError.name,
        },
        durationMs,
      },
      { status: 503 },
    );
  }
}
