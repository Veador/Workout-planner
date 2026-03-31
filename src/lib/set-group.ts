import { parseIntegerAtLeast, parseNonNegativeInteger } from "@/lib/rest-time";

export type PlanGroupMeta = {
  groupSet: number;
  restTimeSeconds: number;
};

export function createSetGroupId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `group-${crypto.randomUUID()}`;
  }

  return `group-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizePlanGroupMeta(
  value: Partial<PlanGroupMeta> | undefined,
  fallback?: Partial<PlanGroupMeta>,
): PlanGroupMeta {
  const resolvedGroupSet =
    parseIntegerAtLeast(value?.groupSet, 1) ??
    parseIntegerAtLeast(fallback?.groupSet, 1) ??
    1;
  const resolvedRestTimeSeconds =
    parseNonNegativeInteger(value?.restTimeSeconds) ??
    parseNonNegativeInteger(fallback?.restTimeSeconds) ??
    0;

  return {
    groupSet: resolvedGroupSet,
    restTimeSeconds: resolvedRestTimeSeconds,
  };
}
