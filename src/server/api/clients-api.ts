import type { Client, WorkoutPlan } from "@/generated/prisma/client";

type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type ApiError = {
  error: string;
};

export type ClientPlanSummaryApiModel = {
  id: string;
  title: string;
  createdAt: string;
};

export type ClientApiModel = {
  id: string;
  fullName: string;
  birthDate: string | null;
  startDate: string | null;
  additionalInfo: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ClientListItemApiModel = ClientApiModel & {
  plans: ClientPlanSummaryApiModel[];
};

export type CreateClientInput = {
  fullName: string;
  birthDate: Date | null;
  startDate: Date | null;
  additionalInfo: string | null;
};

export type UpdateClientInput = {
  fullName?: string;
  birthDate?: Date | null;
  startDate?: Date | null;
  additionalInfo?: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function formatDate(date: Date | null): string | null {
  if (!date) {
    return null;
  }

  return date.toISOString().slice(0, 10);
}

function parseDate(value: unknown, fieldName: string): ValidationResult<Date | null> {
  if (value === undefined || value === null) {
    return { ok: true, data: null };
  }

  if (typeof value !== "string") {
    return { ok: false, error: `${fieldName} must be a date string, null, or omitted.` };
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: true, data: null };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: `${fieldName} must be a valid date string.` };
  }

  return { ok: true, data: parsed };
}

function parseRequiredFullName(value: unknown): ValidationResult<string> {
  if (typeof value !== "string") {
    return { ok: false, error: "fullName must be a string." };
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, error: "fullName is required and cannot be empty." };
  }

  return { ok: true, data: trimmed };
}

export function parseCreateClientInput(payload: unknown): ValidationResult<CreateClientInput> {
  if (!isRecord(payload)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const parsedFullName = parseRequiredFullName(payload.fullName);
  if (!parsedFullName.ok) {
    return parsedFullName;
  }

  const parsedBirthDate = parseDate(payload.birthDate, "birthDate");
  if (!parsedBirthDate.ok) {
    return parsedBirthDate;
  }

  const parsedStartDate = parseDate(payload.startDate, "startDate");
  if (!parsedStartDate.ok) {
    return parsedStartDate;
  }

  const additionalInfoValue = payload.additionalInfo;
  if (
    additionalInfoValue !== undefined &&
    additionalInfoValue !== null &&
    typeof additionalInfoValue !== "string"
  ) {
    return { ok: false, error: "additionalInfo must be a string, null, or omitted." };
  }

  return {
    ok: true,
    data: {
      fullName: parsedFullName.data,
      birthDate: parsedBirthDate.data,
      startDate: parsedStartDate.data,
      additionalInfo:
        typeof additionalInfoValue === "string"
          ? additionalInfoValue
          : additionalInfoValue === null
            ? null
            : null,
    },
  };
}

export function parseUpdateClientInput(payload: unknown): ValidationResult<UpdateClientInput> {
  if (!isRecord(payload)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const hasFullName = Object.prototype.hasOwnProperty.call(payload, "fullName");
  const hasBirthDate = Object.prototype.hasOwnProperty.call(payload, "birthDate");
  const hasStartDate = Object.prototype.hasOwnProperty.call(payload, "startDate");
  const hasAdditionalInfo = Object.prototype.hasOwnProperty.call(payload, "additionalInfo");

  if (!hasFullName && !hasBirthDate && !hasStartDate && !hasAdditionalInfo) {
    return { ok: false, error: "Request body must include at least one updatable field." };
  }

  const result: UpdateClientInput = {};

  if (hasFullName) {
    const parsedFullName = parseRequiredFullName(payload.fullName);
    if (!parsedFullName.ok) {
      return parsedFullName;
    }

    result.fullName = parsedFullName.data;
  }

  if (hasBirthDate) {
    const parsedBirthDate = parseDate(payload.birthDate, "birthDate");
    if (!parsedBirthDate.ok) {
      return parsedBirthDate;
    }
    result.birthDate = parsedBirthDate.data;
  }

  if (hasStartDate) {
    const parsedStartDate = parseDate(payload.startDate, "startDate");
    if (!parsedStartDate.ok) {
      return parsedStartDate;
    }
    result.startDate = parsedStartDate.data;
  }

  if (hasAdditionalInfo) {
    if (payload.additionalInfo !== null && typeof payload.additionalInfo !== "string") {
      return { ok: false, error: "additionalInfo must be a string or null when provided." };
    }
    result.additionalInfo = payload.additionalInfo;
  }

  return { ok: true, data: result };
}

export function toClientApiModel(client: Client): ClientApiModel {
  return {
    id: client.id,
    fullName: client.fullName,
    birthDate: formatDate(client.birthDate),
    startDate: formatDate(client.startDate),
    additionalInfo: client.additionalInfo,
    createdAt: client.createdAt.toISOString(),
    updatedAt: client.updatedAt.toISOString(),
  };
}

export function toClientListItemApiModel(
  client: Client & { workoutPlans: Pick<WorkoutPlan, "id" | "title" | "createdAt">[] },
): ClientListItemApiModel {
  return {
    ...toClientApiModel(client),
    plans: client.workoutPlans.map((plan) => ({
      id: plan.id,
      title: plan.title,
      createdAt: plan.createdAt.toISOString(),
    })),
  };
}
