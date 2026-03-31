import {
  collectAdjacentGroupIds,
  normalizeAdjacentGroupIds,
  type GroupableRow,
} from "@/lib/plan-grouping";
import { parseIntegerAtLeast, parseNonNegativeInteger } from "@/lib/rest-time";
import { normalizePlanGroupMeta } from "@/lib/set-group";

export const planSectionKeys = ["warmup", "workout"] as const;

export type PlanSectionKey = (typeof planSectionKeys)[number];

export type PlanRow = {
  rowId: string;
  name: string;
  singleSet: number;
  reps: string;
  restTimeSeconds: number;
  videoUrl: string;
  additionalInfo: string;
  groupId: string | null;
};

export type PlanSection = PlanRow[];

export type PlanData = {
  warmup: PlanSection;
  workout: PlanSection;
  setMeta: PlanSetMeta;
};

export type PlanSetMeta = Record<string, { groupSet: number; restTimeSeconds: number }>;

export type EditorPlanDocument = {
  id: string;
  clientId: string;
  title: string;
  createdAt: string;
  planData: PlanData;
};

export type PersistedPlanRow = {
  rowId: string;
  name: string;
  singleSet: number;
  reps: string;
  restTimeSeconds: number;
  videoUrl: string | null;
  additionalInfo: string;
  groupId: string | null;
};

export type PersistedPlanData = {
  warmup: PersistedPlanRow[];
  workout: PersistedPlanRow[];
  setMeta: PlanSetMeta;
};

type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

type ApiPlanRecord = {
  id: string;
  clientId: string;
  title: string;
  createdAt: string;
  planData: PersistedPlanData;
};

type FlatRowMetadata = {
  format: "flat-v1";
  notes: string;
};

export { collectAdjacentGroupIds, normalizeAdjacentGroupIds } from "@/lib/plan-grouping";

const FLAT_ROW_METADATA_PREFIX = "__flat_row_v1__:";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function createLocalRowId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `local-row-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyPlanRow(): PlanRow {
  return {
    rowId: createLocalRowId(),
    name: "",
    singleSet: 1,
    reps: "",
    restTimeSeconds: 0,
    videoUrl: "",
    additionalInfo: "",
    groupId: null,
  };
}

function parseApiPlanRow(value: unknown, location: string): ValidationResult<PersistedPlanRow> {
  if (!isRecord(value)) {
    return { ok: false, error: `${location} must be an object.` };
  }

  const rowId = value.rowId;
  if (typeof rowId !== "string" || !rowId.trim()) {
    return { ok: false, error: `${location}.rowId must be a non-empty string.` };
  }

  const name = value.name;
  if (typeof name !== "string") {
    return { ok: false, error: `${location}.name must be a string.` };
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
  if (groupId !== null && typeof groupId !== "string") {
    return { ok: false, error: `${location}.groupId must be a string or null.` };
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

function parseApiPlanSection(
  value: unknown,
  section: PlanSectionKey,
): ValidationResult<PersistedPlanRow[]> {
  if (!Array.isArray(value)) {
    return { ok: false, error: `planData.${section} must be an array.` };
  }

  const parsed: PersistedPlanRow[] = [];

  for (let index = 0; index < value.length; index += 1) {
    const row = parseApiPlanRow(value[index], `planData.${section}[${index}]`);
    if (!row.ok) {
      return row;
    }
    parsed.push(row.data);
  }

  return { ok: true, data: parsed };
}

function parseApiSetMeta(value: unknown): ValidationResult<PlanSetMeta> {
  if (value === undefined || value === null) {
    return { ok: true, data: {} };
  }

  if (!isRecord(value)) {
    return { ok: false, error: "planData.setMeta must be an object." };
  }

  const parsed: PlanSetMeta = {};
  for (const [groupId, metadata] of Object.entries(value)) {
    if (!groupId.trim()) {
      return { ok: false, error: "planData.setMeta keys must be non-empty strings." };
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

export function parseApiPlanRecord(payload: unknown): ValidationResult<ApiPlanRecord> {
  if (!isRecord(payload)) {
    return { ok: false, error: "Plan payload must be an object." };
  }

  const id = payload.id;
  if (typeof id !== "string" || !id.trim()) {
    return { ok: false, error: "Plan id is missing or invalid." };
  }

  const clientId = payload.clientId;
  if (typeof clientId !== "string" || !clientId.trim()) {
    return { ok: false, error: "Plan clientId is missing or invalid." };
  }

  const title = payload.title;
  if (typeof title !== "string") {
    return { ok: false, error: "Plan title is missing or invalid." };
  }

  const createdAt = payload.createdAt;
  if (typeof createdAt !== "string") {
    return { ok: false, error: "Plan createdAt is missing or invalid." };
  }

  const planData = payload.planData;
  if (!isRecord(planData)) {
    return { ok: false, error: "Plan planData is missing or invalid." };
  }

  const warmup = parseApiPlanSection(planData.warmup, "warmup");
  if (!warmup.ok) {
    return warmup;
  }

  const workout = parseApiPlanSection(planData.workout, "workout");
  if (!workout.ok) {
    return workout;
  }

  const setMeta = parseApiSetMeta(planData.setMeta);
  if (!setMeta.ok) {
    return setMeta;
  }

  return {
    ok: true,
    data: {
      id,
      clientId,
      title,
      createdAt,
      planData: {
        warmup: warmup.data,
        workout: workout.data,
        setMeta: setMeta.data,
      },
    },
  };
}

function decodeFlatRowMetadata(additionalInfo: string): FlatRowMetadata | null {
  if (!additionalInfo.startsWith(FLAT_ROW_METADATA_PREFIX)) {
    return null;
  }

  const serialized = additionalInfo.slice(FLAT_ROW_METADATA_PREFIX.length);

  try {
    const parsed = JSON.parse(serialized) as unknown;
    if (!isRecord(parsed)) {
      return null;
    }

    if (
      parsed.format !== "flat-v1" ||
      typeof parsed.notes !== "string"
    ) {
      return null;
    }

    return {
      format: "flat-v1",
      notes: parsed.notes,
    };
  } catch {
    return null;
  }
}

function mapApiRowToEditorRow(row: PersistedPlanRow): PlanRow {
  const metadata = decodeFlatRowMetadata(row.additionalInfo);

  return {
    rowId: row.rowId,
    name: row.name,
    singleSet: row.singleSet,
    reps: row.reps,
    restTimeSeconds: row.restTimeSeconds,
    videoUrl: row.videoUrl ?? "",
    additionalInfo: metadata?.notes ?? row.additionalInfo,
    groupId: row.groupId,
  };
}

function ensureEditableRows(rows: PlanSection): PlanSection {
  if (rows.length > 0) {
    return rows;
  }

  return [createEmptyPlanRow()];
}

function collectAdjacentGroupIndices<TRow extends GroupableRow>(rows: TRow[]): Map<string, number[]> {
  const normalizedRows = normalizeAdjacentGroupIds(rows);
  const validGroupIds = collectAdjacentGroupIds(normalizedRows);
  const adjacentIndices = new Map<string, number[]>();

  normalizedRows.forEach((row, index) => {
    if (!row.groupId || !validGroupIds.has(row.groupId)) {
      return;
    }

    const existing = adjacentIndices.get(row.groupId);
    if (existing) {
      existing.push(index);
      return;
    }

    adjacentIndices.set(row.groupId, [index]);
  });

  return adjacentIndices;
}

function normalizeSetMetaForRows<TRow extends GroupableRow>(
  rows: TRow[],
  sourceSetMeta: PlanSetMeta,
): PlanSetMeta {
  const normalizedRows = normalizeAdjacentGroupIds(rows);
  const adjacentGroupIndices = collectAdjacentGroupIndices(normalizedRows);
  const normalizedSetMeta: PlanSetMeta = {};

  for (const [groupId, indices] of adjacentGroupIndices.entries()) {
    const maxRowRestTimeSeconds = indices.reduce((maxValue, index) => {
      const row = normalizedRows[index];
      if (!row || !("restTimeSeconds" in row)) {
        return maxValue;
      }

      const rowRestTimeSeconds = parseNonNegativeInteger(
        (row as TRow & { restTimeSeconds?: unknown }).restTimeSeconds,
      );
      if (rowRestTimeSeconds === null) {
        return maxValue;
      }

      return Math.max(maxValue, rowRestTimeSeconds);
    }, 0);

    normalizedSetMeta[groupId] = normalizePlanGroupMeta(sourceSetMeta[groupId], {
      groupSet: 1,
      restTimeSeconds: maxRowRestTimeSeconds,
    });
  }

  return normalizedSetMeta;
}

function normalizeGroupedWorkoutRows(
  rows: PlanSection,
): PlanSection {
  const normalizedRows = normalizeAdjacentGroupIds(rows);
  const validGroupIds = collectAdjacentGroupIds(normalizedRows);

  return normalizedRows.map((row) => {
    if (!row.groupId || !validGroupIds.has(row.groupId)) {
      return row;
    }

    return {
      ...row,
      restTimeSeconds: 0,
    };
  });
}

export function toEditorPlanDocument(apiPlan: ApiPlanRecord): EditorPlanDocument {
  const normalizedWarmupRows = ensureEditableRows(
    normalizeAdjacentGroupIds(
      apiPlan.planData.warmup.map((row) => ({
        ...mapApiRowToEditorRow(row),
        singleSet: 1,
        restTimeSeconds: 0,
      })),
    ),
  );
  const workoutRowsFromApi = normalizeAdjacentGroupIds(
    apiPlan.planData.workout.map(mapApiRowToEditorRow),
  );
  const normalizedWorkoutSetMeta = normalizeSetMetaForRows(
    workoutRowsFromApi,
    apiPlan.planData.setMeta,
  );
  const normalizedWorkoutRows = ensureEditableRows(
    normalizeGroupedWorkoutRows(workoutRowsFromApi),
  );
  const normalizedSetMeta = {
    ...normalizeSetMetaForRows(normalizedWarmupRows, apiPlan.planData.setMeta),
    ...normalizedWorkoutSetMeta,
  };

  return {
    id: apiPlan.id,
    clientId: apiPlan.clientId,
    title: apiPlan.title,
    createdAt: apiPlan.createdAt,
    planData: {
      warmup: normalizedWarmupRows,
      workout: normalizedWorkoutRows,
      setMeta: normalizedSetMeta,
    },
  };
}

function hasAnyValue(row: PlanRow): boolean {
  return Boolean(
    row.name.trim() ||
      row.singleSet > 1 ||
      row.reps.trim() ||
      row.restTimeSeconds > 0 ||
      row.videoUrl.trim() ||
      row.additionalInfo.trim(),
  );
}

function serializeRow(
  row: PlanRow,
  location: string,
): ValidationResult<PersistedPlanRow | null> {
  if (!hasAnyValue(row)) {
    return { ok: true, data: null };
  }

  const normalizedName = row.name.trim();
  if (!normalizedName) {
    return { ok: false, error: `${location}: exercise name is required for non-empty rows.` };
  }

  const normalizedRowId = row.rowId.trim();
  if (!normalizedRowId) {
    return { ok: false, error: `${location}: row id is missing.` };
  }

  const normalizedVideoUrl = row.videoUrl.trim();
  const normalizedSingleSet = parseIntegerAtLeast(row.singleSet, 1) ?? 1;

  return {
    ok: true,
    data: {
      rowId: normalizedRowId,
      name: normalizedName,
      singleSet: normalizedSingleSet,
      reps: row.reps.trim(),
      restTimeSeconds: row.restTimeSeconds,
      videoUrl: normalizedVideoUrl ? normalizedVideoUrl : null,
      additionalInfo: row.additionalInfo.trim(),
      groupId: row.groupId,
    },
  };
}

function serializeSection(
  rows: PlanSection,
  section: PlanSectionKey,
): ValidationResult<PersistedPlanRow[]> {
  const serialized: PersistedPlanRow[] = [];

  for (let index = 0; index < rows.length; index += 1) {
    const sourceRow = rows[index];
    const row = serializeRow(
      section === "warmup"
        ? {
            ...sourceRow,
            singleSet: 1,
            restTimeSeconds: 0,
          }
        : sourceRow,
      `${section} row ${index + 1}`,
    );
    if (!row.ok) {
      return row;
    }

    if (row.data) {
      serialized.push(row.data);
    }
  }

  const normalizedRows = normalizeAdjacentGroupIds(serialized);
  if (section !== "workout") {
    return { ok: true, data: normalizedRows };
  }

  const validGroupIds = collectAdjacentGroupIds(normalizedRows);
  const workoutRows = normalizedRows.map((row) => {
    if (!row.groupId || !validGroupIds.has(row.groupId)) {
      return row;
    }

    return {
      ...row,
      restTimeSeconds: 0,
    };
  });

  return { ok: true, data: workoutRows };
}

export function toPersistedPlanData(planData: PlanData): ValidationResult<PersistedPlanData> {
  const warmup = serializeSection(planData.warmup, "warmup");
  if (!warmup.ok) {
    return warmup;
  }

  const workout = serializeSection(planData.workout, "workout");
  if (!workout.ok) {
    return workout;
  }

  const normalizedSetMeta = {
    ...normalizeSetMetaForRows(warmup.data, planData.setMeta),
    ...normalizeSetMetaForRows(workout.data, planData.setMeta),
  };

  return {
    ok: true,
    data: {
      warmup: warmup.data,
      workout: workout.data,
      setMeta: normalizedSetMeta,
    },
  };
}
