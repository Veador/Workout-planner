"use client";

import { useCallback, useEffect } from "react";

import { useCatalogStore } from "@/lib/catalog-store";

export function useExercisesCatalog() {
  const exercises = useCatalogStore((state) => state.exerciseCatalog);
  const isLoading = useCatalogStore((state) => state.isExerciseCatalogLoading);
  const loadError = useCatalogStore((state) => state.exerciseCatalogError);
  const loadExerciseCatalog = useCatalogStore((state) => state.loadExerciseCatalog);
  const upsertExerciseCatalogItem = useCatalogStore((state) => state.upsertExerciseCatalogItem);
  const removeExerciseCatalogItem = useCatalogStore((state) => state.removeExerciseCatalogItem);

  const loadExercises = useCallback(
    async (options?: { force?: boolean }) => {
      await loadExerciseCatalog(options);
    },
    [loadExerciseCatalog],
  );

  useEffect(() => {
    void loadExercises();
  }, [loadExercises]);

  return {
    exercises,
    isLoading,
    loadError,
    loadExercises,
    upsertExerciseCatalogItem,
    removeExerciseCatalogItem,
  };
}
