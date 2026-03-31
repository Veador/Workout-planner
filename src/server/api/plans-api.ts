import type { Prisma, WorkoutPlan } from "@/generated/prisma/client";

import { collectGroupIndicesById, isContiguousIndices } from "@/lib/plan-grouping";
import { parseIntegerAtLeast, parseNonNegativeInteger } from "@/lib/rest-time";

type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

type JsonRecord = Record<string, unknown>;

export type ApiError = {
  error: string;
};

export type PlanRowApiModel = {
  rowId: string;
  name: string;
  singleSet: number;
  reps: string;
  restTimeSeconds: number;
  videoUrl: string | null;
  additionalInfo: string;
  groupId: string | null;
};

export type PlanSetMetaItemApiModel = {
  groupSet: number;
  restTimeSeconds: number;
};

export type PlanSetMetaApiModel = Record<string, PlanSetMetaItemApiModel>;

export type PlanDataApiModel = {
  warmup: PlanRowApiModel[];
  workout: PlanRowApiModel[];
  setMeta: PlanSetMetaApiModel;
};

export type PlanApiModel = {
  id: string;
  clientId: string;
  title: string;
  createdAt: string;
  planData: PlanDataApiModel;
};

export type PlanSummaryApiModel = {
  id: string;
  title: string;
  createdAt: string;
};

export type CreatePlanInput = {
  clientId: string;
  planData: PlanDataApiModel;
};

export type UpdatePlanInput = {
  planData: PlanDataApiModel;
};

export type GetPlansQuery = {
  clientId: string;
};

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null;
}

function parsePlanRow(value: unknown, location: string): ValidationResult<PlanRowApiModel> {
  if (!isRecord(value)) {
    return { ok: false, error: `${location} must be an object.` };
  }

  const rowId = value.rowId;
  if (typeof rowId !== "string" || !rowId.trim()) {
    return { ok: false, error: `${location}.rowId must be a non-empty string.` };
  }

  const name = value.name;
  if (typeof name !== "string" || !name.trim()) {
    return { ok: false, error: `${location}.name must be a non-empty string.` };
  }

  const reps = value.reps;
  if (typeof reps !== "string") {
    return { ok: false, error: `${location}.reps must be a string.` };
  }

  const singleSetRaw = value.singleSet;
  const singleSet =
    singleSetRaw === undefined ? 1 : parseIntegerAtLeast(singleSetRaw, 1);
  if (singleSet === null) {
    return { ok: false, error: `${location}.singleSet must be an integer greater than or equal to 1.` };
  }

  const restTimeSeconds = parseNonNegativeInteger(value.restTimeSeconds);
  if (restTimeSeconds === null) {
    return { ok: false, error: `${location}.restTimeSeconds must be a non-negative integer.` };
  }

  const videoUrl = value.videoUrl;
  if (videoUrl !== null && typeof videoUrl !== "string") {
    return { ok: false, error: `${location}.videoUrl must be a string or null.` };
  }

  const additionalInfo = value.additionalInfo;
  if (typeof additionalInfo !== "string") {
    return { ok: false, error: `${location}.additionalInfo must be a string.` };
  }

  const groupId = value.groupId;
  if (groupId !== null && (typeof groupId !== "string" || !groupId.trim())) {
    return { ok: false, error: `${location}.groupId must be a non-empty string or null.` };
  }

  return {
    ok: true,
    data: {
      rowId,
      name,
      singleSet,
      reps,
      restTimeSeconds,
      videoUrl,
      additionalInfo,
      groupId,
    },
  };
}

function parseSetMeta(value: unknown): ValidationResult<PlanSetMetaApiModel> {
  if (value === undefined || value === null) {
    return { ok: true, data: {} };
  }

  if (!isRecord(value)) {
    return { ok: false, error: "planData.setMeta must be an object when provided." };
  }

  const parsed: PlanSetMetaApiModel = {};
  for (const [groupId, metadata] of Object.entries(value)) {
    if (!groupId.trim()) {
      return { ok: false, error: "planData.setMeta keys must be non-empty groupId strings." };
    }

    if (!isRecord(metadata)) {
      return { ok: false, error: `planData.setMeta.${groupId} must be an object.` };
    }

    const groupSet = parseIntegerAtLeast(metadata.groupSet, 1);
    if (groupSet === null) {
      return {
        ok: false,
        error: `planData.setMeta.${groupId}.groupSet must be an integer greater than or equal to 1.`,
      };
    }
    const restTimeSeconds =
      metadata.restTimeSeconds === undefined
        ? 0
        : parseNonNegativeInteger(metadata.restTimeSeconds);
    if (restTimeSeconds === null) {
      return {
        ok: false,
        error: `planData.setMeta.${groupId}.restTimeSeconds must be a non-negative integer.`,
      };
    }

    parsed[groupId] = { groupSet, restTimeSeconds };
  }

  return { ok: true, data: parsed };
}

function validateSectionGroups(
  rows: PlanRowApiModel[],
  sectionName: "warmup" | "workout",
): ValidationResult<null> {
  const indicesByGroupId = collectGroupIndicesById(rows);

  for (const [groupId, indices] of indicesByGroupId.entries()) {
    if (indices.length < 2) {
      return {
        ok: false,
        error: `planData.${sectionName} groupId "${groupId}" must link at least two rows.`,
      };
    }

    if (!isContiguousIndices(indices)) {
      return {
        ok: false,
        error: `planData.${sectionName} groupId "${groupId}" rows must be adjacent.`,
      };
    }
  }

  return { ok: true, data: null };
}

function parsePlanSection(
  value: unknown,
  sectionName: "warmup" | "workout",
): ValidationResult<PlanRowApiModel[]> {
  if (!Array.isArray(value)) {
    return { ok: false, error: `planData.${sectionName} must be an array.` };
  }

  const parsedRows: PlanRowApiModel[] = [];

  for (let index = 0; index < value.length; index += 1) {
    const parsedRow = parsePlanRow(value[index], `planData.${sectionName}[${index}]`);
    if (!parsedRow.ok) {
      return parsedRow;
    }
    parsedRows.push(parsedRow.data);
  }

  const normalizedRows =
    sectionName === "warmup"
      ? parsedRows.map((row) => ({
          ...row,
          singleSet: 1,
          restTimeSeconds: 0,
        }))
      : parsedRows;

  const groupsValidation = validateSectionGroups(normalizedRows, sectionName);
  if (!groupsValidation.ok) {
    return groupsValidation;
  }

  return { ok: true, data: normalizedRows };
}

export function parsePlanData(value: unknown): ValidationResult<PlanDataApiModel> {
  if (!isRecord(value)) {
    return { ok: false, error: "planData must be an object." };
  }

  const warmupParsed = parsePlanSection(value.warmup, "warmup");
  if (!warmupParsed.ok) {
    return warmupParsed;
  }

  const workoutParsed = parsePlanSection(value.workout, "workout");
  if (!workoutParsed.ok) {
    return workoutParsed;
  }

  const setMetaParsed = parseSetMeta(value.setMeta);
  if (!setMetaParsed.ok) {
    return setMetaParsed;
  }

  const rowIds = new Set<string>();

  for (const row of [...warmupParsed.data, ...workoutParsed.data]) {
    if (rowIds.has(row.rowId)) {
      return { ok: false, error: `planData rowId "${row.rowId}" must be unique within a plan.` };
    }
    rowIds.add(row.rowId);
  }

  const warmupGroupIds = new Set(
    warmupParsed.data.map((row) => row.groupId).filter((groupId): groupId is string => Boolean(groupId)),
  );
  const workoutGroupIds = new Set(
    workoutParsed.data.map((row) => row.groupId).filter((groupId): groupId is string => Boolean(groupId)),
  );

  for (const groupId of warmupGroupIds) {
    if (workoutGroupIds.has(groupId)) {
      return {
        ok: false,
        error: `groupId "${groupId}" cannot span both warmup and workout sections.`,
      };
    }
  }

  const groupRestTimeFallback = new Map<string, number>();
  for (const row of [...warmupParsed.data, ...workoutParsed.data]) {
    if (!row.groupId) {
      continue;
    }

    const current = groupRestTimeFallback.get(row.groupId) ?? 0;
    groupRestTimeFallback.set(row.groupId, Math.max(current, row.restTimeSeconds));
  }

  const normalizedWarmupRows = warmupParsed.data.map((row) => ({
    ...row,
    restTimeSeconds: 0,
  }));
  const normalizedWorkoutRows = workoutParsed.data.map((row) =>
    row.groupId
      ? {
          ...row,
          restTimeSeconds: 0,
        }
      : row,
  );

  const referencedGroupIds = new Set([...warmupGroupIds, ...workoutGroupIds]);
  const normalizedSetMeta: PlanSetMetaApiModel = {};
  for (const groupId of referencedGroupIds) {
    const existing = setMetaParsed.data[groupId];
    normalizedSetMeta[groupId] = {
      groupSet: existing?.groupSet ?? 1,
      restTimeSeconds: existing?.restTimeSeconds ?? groupRestTimeFallback.get(groupId) ?? 0,
    };
  }

  return {
    ok: true,
    data: {
      warmup: normalizedWarmupRows,
      workout: normalizedWorkoutRows,
      setMeta: normalizedSetMeta,
    },
  };
}

export function parseGetPlansQuery(searchParams: URLSearchParams): ValidationResult<GetPlansQuery> {
  const clientId = searchParams.get("clientId");

  if (!clientId || !clientId.trim()) {
    return { ok: false, error: "clientId query parameter is required." };
  }

  return {
    ok: true,
    data: {
      clientId: clientId.trim(),
    },
  };
}

export function parseCreatePlanInput(payload: unknown): ValidationResult<CreatePlanInput> {
  if (!isRecord(payload)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const clientId = payload.clientId;
  if (typeof clientId !== "string" || !clientId.trim()) {
    return { ok: false, error: "clientId is required and must be a non-empty string." };
  }

  const parsedPlanData = parsePlanData(payload.planData);
  if (!parsedPlanData.ok) {
    return parsedPlanData;
  }

  return {
    ok: true,
    data: {
      clientId: clientId.trim(),
      planData: parsedPlanData.data,
    },
  };
}

export function parseUpdatePlanInput(payload: unknown): ValidationResult<UpdatePlanInput> {
  if (!isRecord(payload)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const hasPlanData = Object.prototype.hasOwnProperty.call(payload, "planData");
  if (!hasPlanData) {
    return { ok: false, error: "Request body must include planData." };
  }

  const parsedPlanData = parsePlanData(payload.planData);
  if (!parsedPlanData.ok) {
    return parsedPlanData;
  }

  return {
    ok: true,
    data: {
      planData: parsedPlanData.data,
    },
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function createPlanTitle(date: Date): string {
  const day = pad2(date.getDate());
  const month = pad2(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());

  return `Plan ${day}.${month}.${year} ${hours}:${minutes}`;
}

export function toPlanDataInputJson(planData: PlanDataApiModel): Prisma.InputJsonValue {
  return planData as Prisma.InputJsonValue;
}

export function tryToPlanApiModel(
  plan: Pick<WorkoutPlan, "id" | "clientId" | "title" | "createdAt" | "planData">,
): ValidationResult<PlanApiModel> {
  const parsedPlanData = parsePlanData(plan.planData);
  if (!parsedPlanData.ok) {
    return {
      ok: false,
      error: `Stored plan_data is invalid for plan ${plan.id}: ${parsedPlanData.error}`,
    };
  }

  return {
    ok: true,
    data: {
      id: plan.id,
      clientId: plan.clientId,
      title: plan.title,
      createdAt: plan.createdAt.toISOString(),
      planData: parsedPlanData.data,
    },
  };
}

export function toPlanApiModel(
  plan: Pick<WorkoutPlan, "id" | "clientId" | "title" | "createdAt" | "planData">,
): PlanApiModel {
  const mappedPlan = tryToPlanApiModel(plan);
  if (!mappedPlan.ok) {
    throw new Error(mappedPlan.error);
  }

  return mappedPlan.data;
}

export function toPlanSummaryApiModel(
  plan: Pick<WorkoutPlan, "id" | "title" | "createdAt">,
): PlanSummaryApiModel {
  return {
    id: plan.id,
    title: plan.title,
    createdAt: plan.createdAt.toISOString(),
  };
}
