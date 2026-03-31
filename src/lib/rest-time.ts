export function isIntegerAtLeast(value: unknown, minimum: number): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    Number.isSafeInteger(value) &&
    value >= minimum
  );
}

export function parseIntegerAtLeast(value: unknown, minimum: number): number | null {
  if (isIntegerAtLeast(value, minimum)) {
    return value;
  }

  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) && parsed >= minimum ? parsed : null;
  }

  return null;
}

export function isNonNegativeInteger(value: unknown): value is number {
  return isIntegerAtLeast(value, 0);
}

export function parseNonNegativeInteger(value: unknown): number | null {
  return parseIntegerAtLeast(value, 0);
}

export function coerceSecondsFromInput(input: string): number {
  const trimmed = input.trim();
  if (!trimmed) {
    return 0;
  }

  if (!/^\d+$/.test(trimmed)) {
    return 0;
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return 0;
  }

  return parsed;
}

export function formatRestTimeSeconds(seconds: number): string {
  const normalized = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;

  if (normalized < 60) {
    return `${normalized} sec`;
  }

  const minutes = Math.floor(normalized / 60);
  const remainderSeconds = normalized % 60;

  if (remainderSeconds === 0) {
    return `${minutes} min`;
  }

  return `${minutes} min ${remainderSeconds} sec`;
}
