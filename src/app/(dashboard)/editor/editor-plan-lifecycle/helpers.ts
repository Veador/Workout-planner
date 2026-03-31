import {
  createEmptyPlanRow,
  toPersistedPlanData,
  type EditorPlanDocument,
  type PersistedPlanData,
} from "@/lib/editor-model";
import type { ClientCatalogItem, ExerciseCatalogItem } from "@/lib/catalog-store";

import { BACK_GUARD_HISTORY_STATE_KEY } from "./constants";
import type { PlanRecord, PlanSummary, SavedPlanSnapshot } from "./types";

type ApiError = {
  error?: string;
};

export function createInitialPlanData(warmupDefaults: ExerciseCatalogItem[]): PersistedPlanData {
  const warmupRows = warmupDefaults
    .filter((exercise) => exercise.name.trim())
    .map((exercise) => {
      const row = createEmptyPlanRow();
      return {
        rowId: row.rowId,
        name: exercise.name.trim(),
        singleSet: 1,
        reps: exercise.defaultReps,
        restTimeSeconds: 0,
        videoUrl: exercise.videoUrl,
        additionalInfo: exercise.additionalInfo ?? "",
        groupId: null,
      };
    });

  return {
    warmup: warmupRows,
    workout: [],
    setMeta: {},
  };
}

export function sortPlansNewestFirst(plans: PlanSummary[]): PlanSummary[] {
  return [...plans].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function sortClientsForSearch(clients: ClientCatalogItem[]): ClientCatalogItem[] {
  return [...clients].sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function sortExercisesForSuggestions(exercises: ExerciseCatalogItem[]): ExerciseCatalogItem[] {
  return [...exercises].sort((a, b) => a.name.localeCompare(b.name));
}

export async function parseApiError(response: Response, fallbackMessage: string): Promise<string> {
  try {
    const data = (await response.json()) as ApiError;
    return data.error ?? fallbackMessage;
  } catch {
    return fallbackMessage;
  }
}

export function toSummary(plan: PlanRecord): PlanSummary {
  return {
    id: plan.id,
    title: plan.title,
    createdAt: plan.createdAt,
  };
}

export function isEditorRoutePath(pathname: string): boolean {
  return pathname === "/editor" || pathname.startsWith("/editor/");
}

export function isBackGuardHistoryState(state: unknown): boolean {
  if (!state || typeof state !== "object") {
    return false;
  }

  return Boolean((state as Record<string, unknown>)[BACK_GUARD_HISTORY_STATE_KEY]);
}

export function toInternalRelativeHref(rawHref: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const url = new URL(rawHref, window.location.href);
    if (url.origin !== window.location.origin) {
      return null;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function createSavedPlanSnapshot(document: EditorPlanDocument): SavedPlanSnapshot | null {
  const persisted = toPersistedPlanData(document.planData);
  if (!persisted.ok) {
    return null;
  }

  return {
    planId: document.id,
    serializedPlanData: JSON.stringify(persisted.data),
    payload: {
      id: document.id,
      clientId: document.clientId,
      title: document.title,
      createdAt: document.createdAt,
      planData: persisted.data,
    },
  };
}

export function serializeCurrentPlanData(document: EditorPlanDocument): string {
  const persisted = toPersistedPlanData(document.planData);
  if (persisted.ok) {
    return JSON.stringify(persisted.data);
  }

  return `invalid:${JSON.stringify(document.planData)}`;
}
