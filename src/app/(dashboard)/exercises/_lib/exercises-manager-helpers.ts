import type { ExerciseCatalogItem } from "@/lib/catalog-store";

import type { ExerciseForm, ExercisesApiError } from "../_types/exercises-manager-types";

export const EMPTY_EXERCISE_FORM: ExerciseForm = {
  name: "",
  defaultSingleSet: 1,
  defaultReps: "",
  restTimeSeconds: 0,
  videoUrl: "",
  isWarmupDefault: false,
  additionalInfo: "",
};

export function toExerciseForm(exercise: ExerciseCatalogItem): ExerciseForm {
  return {
    name: exercise.name,
    defaultSingleSet: exercise.defaultSingleSet,
    defaultReps: exercise.defaultReps,
    restTimeSeconds: exercise.restTimeSeconds,
    videoUrl: exercise.videoUrl ?? "",
    isWarmupDefault: exercise.isWarmupDefault,
    additionalInfo: exercise.additionalInfo ?? "",
  };
}

export function sortExercisesNewestFirst(exercises: ExerciseCatalogItem[]): ExerciseCatalogItem[] {
  return [...exercises].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function parseExercisesApiError(
  response: Response,
  fallbackMessage: string,
): Promise<string> {
  try {
    const json = (await response.json()) as ExercisesApiError;
    return json.error ?? fallbackMessage;
  } catch {
    return fallbackMessage;
  }
}

export function buildExercisePayload(form: ExerciseForm) {
  return {
    name: form.name.trim(),
    defaultSingleSet: form.defaultSingleSet,
    defaultReps: form.defaultReps,
    restTimeSeconds: form.restTimeSeconds,
    videoUrl: form.videoUrl.trim() || null,
    isWarmupDefault: form.isWarmupDefault,
    additionalInfo: form.additionalInfo.trim() || null,
  };
}
