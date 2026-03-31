type RuntimeDebugPayload = Record<string, unknown>;

const ENABLED_DEBUG_VALUES = new Set(["1", "true", "yes", "on"]);
const MAX_ERROR_MESSAGE_LENGTH = 240;

function normalizeDebugFlag(value: string | undefined): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export const isRuntimeDebugEnabled = ENABLED_DEBUG_VALUES.has(
  normalizeDebugFlag(process.env.APP_RUNTIME_DEBUG),
);

function sanitizeErrorMessage(message: string): string {
  const sanitized = message
    .replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "[redacted-connection-string]")
    .replace(/\b(password|secret|token|cookie)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]");

  if (sanitized.length <= MAX_ERROR_MESSAGE_LENGTH) {
    return sanitized;
  }

  return `${sanitized.slice(0, MAX_ERROR_MESSAGE_LENGTH)}…`;
}

export type RuntimeDebugError = {
  name: string;
  message: string;
  code?: string;
};

export function serializeRuntimeDebugError(error: unknown): RuntimeDebugError {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;

    return {
      name: error.name || "Error",
      message: sanitizeErrorMessage(error.message),
      ...(typeof code === "string" ? { code } : {}),
    };
  }

  if (typeof error === "string") {
    return {
      name: "Error",
      message: sanitizeErrorMessage(error),
    };
  }

  return {
    name: "UnknownError",
    message: "Non-error value thrown.",
  };
}

export function runtimeDebugLog(event: string, payload: RuntimeDebugPayload = {}): void {
  if (!isRuntimeDebugEnabled) {
    return;
  }

  console.info(
    "[runtime-debug]",
    JSON.stringify({
      event,
      ts: new Date().toISOString(),
      ...payload,
    }),
  );
}
