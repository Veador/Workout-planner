import { runtimeDebugLog } from "@/server/diagnostics/runtime-debug";
import { initializeProcessRuntimeDiagnostics } from "@/server/diagnostics/process-runtime-diagnostics";

export async function register() {
  const runtime = process.env.NEXT_RUNTIME ?? "nodejs";
  if (runtime !== "nodejs") {
    runtimeDebugLog("startup.instrumentation.skipped_non_node_runtime", { runtime });
    return;
  }

  runtimeDebugLog("startup.instrumentation.register");
  initializeProcessRuntimeDiagnostics();
}
