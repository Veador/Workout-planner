import { auth } from "@/auth";
import { runtimeDebugLog, serializeRuntimeDebugError } from "@/server/diagnostics/runtime-debug";

export async function getAuthenticatedTrainerId(): Promise<string | null> {
  runtimeDebugLog("api.auth.getAuthenticatedTrainerId.start");

  try {
    const session = await auth();
    const trainerId = session?.user?.id;
    if (typeof trainerId !== "string") {
      runtimeDebugLog("api.auth.getAuthenticatedTrainerId.no_session_user");
      return null;
    }

    const normalizedTrainerId = trainerId.trim();
    const resolvedTrainerId = normalizedTrainerId || null;
    runtimeDebugLog("api.auth.getAuthenticatedTrainerId.resolved", {
      hasTrainerId: Boolean(resolvedTrainerId),
    });
    return resolvedTrainerId;
  } catch (error) {
    runtimeDebugLog("api.auth.getAuthenticatedTrainerId.error", {
      error: serializeRuntimeDebugError(error),
    });
    throw error;
  }
}
