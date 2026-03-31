import { runtimeDebugLog, serializeRuntimeDebugError, isRuntimeDebugEnabled } from "@/server/diagnostics/runtime-debug";

const HEARTBEAT_INTERVAL_MS = 15_000;

const globalForProcessDiagnostics = globalThis as typeof globalThis & {
  __fitnessProcessDiagnosticsStarted?: boolean;
};

function getProcessMeta() {
  return {
    pid: process.pid,
    uptimeSeconds: Math.floor(process.uptime()),
    nodeEnv: process.env.NODE_ENV ?? "unknown",
  };
}

function logProcessEvent(event: string, payload: Record<string, unknown> = {}): void {
  runtimeDebugLog(event, {
    ...getProcessMeta(),
    ...payload,
  });
}

function serializeUnhandledRejectionReason(reason: unknown) {
  if (reason instanceof Error || typeof reason === "string") {
    return serializeRuntimeDebugError(reason);
  }

  return {
    name: "UnhandledRejection",
    message: "Promise rejected with non-error value.",
  };
}

export function initializeProcessRuntimeDiagnostics(): void {
  if (!isRuntimeDebugEnabled) {
    return;
  }

  if (globalForProcessDiagnostics.__fitnessProcessDiagnosticsStarted) {
    logProcessEvent("process.diagnostics.already_started");
    return;
  }

  globalForProcessDiagnostics.__fitnessProcessDiagnosticsStarted = true;

  logProcessEvent("process.diagnostics.started", {
    heartbeatIntervalMs: HEARTBEAT_INTERVAL_MS,
  });

  const interval = setInterval(() => {
    logProcessEvent("process.heartbeat");
  }, HEARTBEAT_INTERVAL_MS);

  interval.unref?.();

  process.on("uncaughtException", (error) => {
    logProcessEvent("process.uncaught_exception", {
      error: serializeRuntimeDebugError(error),
    });
  });

  process.on("unhandledRejection", (reason) => {
    logProcessEvent("process.unhandled_rejection", {
      reason: serializeUnhandledRejectionReason(reason),
    });
  });

  process.on("SIGTERM", () => {
    logProcessEvent("process.signal.sigterm");
  });

  process.on("SIGINT", () => {
    logProcessEvent("process.signal.sigint");
  });

  process.on("beforeExit", (code) => {
    logProcessEvent("process.before_exit", { code });
  });

  process.on("exit", (code) => {
    logProcessEvent("process.exit", { code });
  });
}
