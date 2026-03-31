import type { ExerciseCatalogItem } from "@/lib/catalog-store";

export type ExercisesApiError = {
  error?: string;
};

export type ExerciseForm = {
  name: string;
  defaultSingleSet: number;
  defaultReps: string;
  restTimeSeconds: number;
  videoUrl: string;
  isWarmupDefault: boolean;
  additionalInfo: string;
};

export type ExerciseFormFields = Pick<
  ExerciseCatalogItem,
  "name" | "defaultSingleSet" | "defaultReps" | "restTimeSeconds" | "isWarmupDefault"
> & {
  videoUrl: string;
  additionalInfo: string;
};
