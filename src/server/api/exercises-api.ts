import type { Exercise } from "@/generated/prisma/client";

import { parseIntegerAtLeast, parseNonNegativeInteger } from "@/lib/rest-time";

export type ExerciseApiModel = {
  id: string;
  name: string;
  defaultSingleSet: number;
  defaultReps: string;
  restTimeSeconds: number;
  videoUrl: string | null;
  isWarmupDefault: boolean;
  additionalInfo: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApiError = {
  error: string;
};

export type CreateExerciseInput = {
  name: string;
  defaultSingleSet: number;
  defaultReps: string;
  restTimeSeconds: number;
  videoUrl: string | null;
  isWarmupDefault: boolean;
  additionalInfo: string | null;
};

export type UpdateExerciseInput = Partial<CreateExerciseInput>;

type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidUrl(value: string): boolean {
  try {
    // URL throws when value is malformed.
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

function hasLegacyVideoLinkField(payload: Record<string, unknown>): boolean {
  return Object.prototype.hasOwnProperty.call(payload, "videoLink");
}

function resolveVideoUrl(payload: Record<string, unknown>): ValidationResult<string | null> {
  const candidate = payload.videoUrl;
  if (candidate === undefined || candidate === null) {
    return { ok: true, data: null };
  }

  if (typeof candidate !== "string") {
    return { ok: false, error: "videoUrl must be a string, null, or omitted." };
  }

  const trimmed = candidate.trim();
  if (!trimmed) {
    return { ok: true, data: null };
  }

  if (!isValidUrl(trimmed)) {
    return { ok: false, error: "videoUrl must be a valid URL." };
  }

  return { ok: true, data: trimmed };
}

export function toExerciseApiModel(exercise: Exercise): ExerciseApiModel {
  return {
    id: exercise.id,
    name: exercise.name,
    defaultSingleSet: exercise.defaultSingleSet,
    defaultReps: exercise.defaultReps,
    restTimeSeconds: exercise.restTimeSeconds,
    videoUrl: exercise.videoUrl,
    isWarmupDefault: exercise.isWarmupDefault,
    additionalInfo: exercise.additionalInfo,
    createdAt: exercise.createdAt.toISOString(),
    updatedAt: exercise.updatedAt.toISOString(),
  };
}

export function parseCreateExerciseInput(payload: unknown): ValidationResult<CreateExerciseInput> {
  if (!isRecord(payload)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  if (hasLegacyVideoLinkField(payload)) {
    return { ok: false, error: "videoLink is no longer supported. Use videoUrl." };
  }

  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  if (!name) {
    return { ok: false, error: "name is required and cannot be empty." };
  }

  const defaultRepsValue = payload.defaultReps;
  const defaultSingleSetValue = payload.defaultSingleSet;
  const restTimeSecondsValue = payload.restTimeSeconds;
  const additionalInfoValue = payload.additionalInfo;
  const isWarmupDefaultValue = payload.isWarmupDefault;

  if (defaultRepsValue !== undefined && typeof defaultRepsValue !== "string") {
    return { ok: false, error: "defaultReps must be a string when provided." };
  }

  if (defaultSingleSetValue !== undefined) {
    const parsedDefaultSingleSet = parseIntegerAtLeast(defaultSingleSetValue, 1);
    if (parsedDefaultSingleSet === null) {
      return { ok: false, error: "defaultSingleSet must be an integer greater than or equal to 1 when provided." };
    }
  }

  if (restTimeSecondsValue !== undefined) {
    const parsedRestTimeSeconds = parseNonNegativeInteger(restTimeSecondsValue);
    if (parsedRestTimeSeconds === null) {
      return { ok: false, error: "restTimeSeconds must be a non-negative integer when provided." };
    }
  }

  if (
    additionalInfoValue !== undefined &&
    additionalInfoValue !== null &&
    typeof additionalInfoValue !== "string"
  ) {
    return { ok: false, error: "additionalInfo must be a string, null, or omitted." };
  }

  if (isWarmupDefaultValue !== undefined && typeof isWarmupDefaultValue !== "boolean") {
    return { ok: false, error: "isWarmupDefault must be a boolean when provided." };
  }

  const parsedVideoUrl = resolveVideoUrl(payload);
  if (!parsedVideoUrl.ok) {
    return parsedVideoUrl;
  }

  return {
    ok: true,
    data: {
      name,
      defaultSingleSet:
        defaultSingleSetValue === undefined ? 1 : (parseIntegerAtLeast(defaultSingleSetValue, 1) ?? 1),
      defaultReps: typeof defaultRepsValue === "string" ? defaultRepsValue : "",
      restTimeSeconds:
        restTimeSecondsValue === undefined ? 0 : (parseNonNegativeInteger(restTimeSecondsValue) ?? 0),
      videoUrl: parsedVideoUrl.data,
      isWarmupDefault: typeof isWarmupDefaultValue === "boolean" ? isWarmupDefaultValue : false,
      additionalInfo:
        typeof additionalInfoValue === "string"
          ? additionalInfoValue
          : additionalInfoValue === null
            ? null
            : null,
    },
  };
}

export function parseUpdateExerciseInput(payload: unknown): ValidationResult<UpdateExerciseInput> {
  if (!isRecord(payload)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const hasName = Object.prototype.hasOwnProperty.call(payload, "name");
  const hasDefaultReps = Object.prototype.hasOwnProperty.call(payload, "defaultReps");
  const hasDefaultSingleSet = Object.prototype.hasOwnProperty.call(payload, "defaultSingleSet");
  const hasRestTimeSeconds = Object.prototype.hasOwnProperty.call(payload, "restTimeSeconds");
  const hasAdditionalInfo = Object.prototype.hasOwnProperty.call(payload, "additionalInfo");
  const hasIsWarmupDefault = Object.prototype.hasOwnProperty.call(payload, "isWarmupDefault");
  const hasVideoUrl = Object.prototype.hasOwnProperty.call(payload, "videoUrl");

  if (hasLegacyVideoLinkField(payload)) {
    return { ok: false, error: "videoLink is no longer supported. Use videoUrl." };
  }

  if (
    !hasName &&
    !hasDefaultReps &&
    !hasDefaultSingleSet &&
    !hasRestTimeSeconds &&
    !hasAdditionalInfo &&
    !hasIsWarmupDefault &&
    !hasVideoUrl
  ) {
    return { ok: false, error: "Request body must include at least one updatable field." };
  }

  const update: UpdateExerciseInput = {};

  if (hasName) {
    if (typeof payload.name !== "string" || !payload.name.trim()) {
      return { ok: false, error: "name cannot be empty when provided." };
    }
    update.name = payload.name.trim();
  }

  if (hasDefaultReps) {
    if (typeof payload.defaultReps !== "string") {
      return { ok: false, error: "defaultReps must be a string when provided." };
    }
    update.defaultReps = payload.defaultReps;
  }

  if (hasDefaultSingleSet) {
    const parsedDefaultSingleSet = parseIntegerAtLeast(payload.defaultSingleSet, 1);
    if (parsedDefaultSingleSet === null) {
      return { ok: false, error: "defaultSingleSet must be an integer greater than or equal to 1 when provided." };
    }
    update.defaultSingleSet = parsedDefaultSingleSet;
  }

  if (hasRestTimeSeconds) {
    const parsedRestTimeSeconds = parseNonNegativeInteger(payload.restTimeSeconds);
    if (parsedRestTimeSeconds === null) {
      return { ok: false, error: "restTimeSeconds must be a non-negative integer when provided." };
    }
    update.restTimeSeconds = parsedRestTimeSeconds;
  }

  if (hasAdditionalInfo) {
    if (payload.additionalInfo !== null && typeof payload.additionalInfo !== "string") {
      return { ok: false, error: "additionalInfo must be a string or null when provided." };
    }
    update.additionalInfo = payload.additionalInfo;
  }

  if (hasIsWarmupDefault) {
    if (typeof payload.isWarmupDefault !== "boolean") {
      return { ok: false, error: "isWarmupDefault must be a boolean when provided." };
    }
    update.isWarmupDefault = payload.isWarmupDefault;
  }

  if (hasVideoUrl) {
    const parsedVideoUrl = resolveVideoUrl(payload);
    if (!parsedVideoUrl.ok) {
      return parsedVideoUrl;
    }
    update.videoUrl = parsedVideoUrl.data;
  }

  return { ok: true, data: update };
}
