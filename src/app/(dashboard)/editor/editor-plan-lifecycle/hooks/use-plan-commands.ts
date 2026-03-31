import { useCallback, useState, type Dispatch, type SetStateAction } from "react";

import type { EditorPlanDocument } from "@/lib/editor-model";
import { type AppLocale } from "@/lib/locale";
import type { ClientCatalogItem } from "@/lib/catalog-store";
import { useCatalogStore } from "@/lib/catalog-store";
import { exportPlanPdf } from "@/lib/plan-pdf";

import {
  createInitialPlanData,
  createSavedPlanSnapshot,
  parseApiError,
  sortPlansNewestFirst,
  toSummary,
} from "../helpers";
import type {
  PendingLeaveAction,
  PlanRecord,
  PlanSummary,
  SavedPlanSnapshot,
} from "../types";

type UsePlanCommandsParams = {
  selectedClientId: string | null;
  selectedClientFullName: string;
  loadedPlan: EditorPlanDocument | null;
  clients: ClientCatalogItem[];
  loadExerciseCatalog: (options?: { force?: boolean }) => Promise<void>;
  upsertClientCatalogItem: (item: ClientCatalogItem) => void;
  hydratePlan: (
    payload: unknown,
    options?: {
      expectedClientId?: string;
    },
  ) => EditorPlanDocument | null;
  savePlan: () => Promise<EditorPlanDocument | null>;
  setSelectedPlanId: (planId: string | null) => void;
  setLastSavedSnapshot: Dispatch<SetStateAction<SavedPlanSnapshot | null>>;
  runGuardedAction: (action: PendingLeaveAction) => void;
  upsertPlanSummary: (plan: PlanSummary) => void;
  setCreateError: (error: string | null) => void;
  setPlanError: (error: string | null) => void;
  setSaveError: (error: string | null) => void;
  setExportError: (error: string | null) => void;
  closeExportLanguageMenu: () => void;
  errorSelectClientBeforeCreateMessage: string;
  unexpectedApiErrorMessage: string;
  errorCreatePlanFailedMessage: string;
  errorExportPdfFailedMessage: string;
};

export function usePlanCommands({
  selectedClientId,
  selectedClientFullName,
  loadedPlan,
  clients,
  loadExerciseCatalog,
  upsertClientCatalogItem,
  hydratePlan,
  savePlan,
  setSelectedPlanId,
  setLastSavedSnapshot,
  runGuardedAction,
  upsertPlanSummary,
  setCreateError,
  setPlanError,
  setSaveError,
  setExportError,
  closeExportLanguageMenu,
  errorSelectClientBeforeCreateMessage,
  unexpectedApiErrorMessage,
  errorCreatePlanFailedMessage,
  errorExportPdfFailedMessage,
}: UsePlanCommandsParams) {
  const [isCreating, setIsCreating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const createPlanForSelectedClient = useCallback(async (clientId: string) => {
    if (!clientId) {
      return;
    }

    setCreateError(null);
    setSaveError(null);
    setPlanError(null);
    setExportError(null);
    setIsCreating(true);

    try {
      await loadExerciseCatalog();
      const exerciseCatalog = useCatalogStore.getState().exerciseCatalog;
      const warmupDefaults = exerciseCatalog.filter((exercise) => exercise.isWarmupDefault);

      const response = await fetch("/api/plans", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId,
          planData: createInitialPlanData(warmupDefaults),
        }),
      });

      if (!response.ok) {
        const message = await parseApiError(response, unexpectedApiErrorMessage);
        throw new Error(message);
      }

      const createdPlan = (await response.json()) as PlanRecord;
      const createdSummary = toSummary(createdPlan);

      upsertPlanSummary(createdSummary);

      const currentClient = clients.find((clientOption) => clientOption.id === clientId);
      if (currentClient) {
        const nextClientPlans = sortPlansNewestFirst([
          createdSummary,
          ...currentClient.plans.filter((plan) => plan.id !== createdSummary.id),
        ]);

        upsertClientCatalogItem({
          ...currentClient,
          plans: nextClientPlans,
        });
      }

      const hydrated = hydratePlan(createdPlan, { expectedClientId: clientId });
      if (!hydrated) {
        setSelectedPlanId(null);
        return;
      }

      const snapshot = createSavedPlanSnapshot(hydrated);
      if (snapshot) {
        setLastSavedSnapshot(snapshot);
      }

      setSelectedPlanId(hydrated.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : errorCreatePlanFailedMessage;
      setCreateError(message);
    } finally {
      setIsCreating(false);
    }
  }, [
    clients,
    errorCreatePlanFailedMessage,
    hydratePlan,
    loadExerciseCatalog,
    setCreateError,
    setExportError,
    setLastSavedSnapshot,
    setPlanError,
    setSaveError,
    setSelectedPlanId,
    unexpectedApiErrorMessage,
    upsertClientCatalogItem,
    upsertPlanSummary,
  ]);

  const handleCreatePlan = useCallback(async () => {
    if (!selectedClientId) {
      setCreateError(errorSelectClientBeforeCreateMessage);
      return;
    }

    if (loadedPlan) {
      runGuardedAction({
        run: async () => {
          await createPlanForSelectedClient(selectedClientId);
        },
      });
      return;
    }

    await createPlanForSelectedClient(selectedClientId);
  }, [
    createPlanForSelectedClient,
    errorSelectClientBeforeCreateMessage,
    loadedPlan,
    runGuardedAction,
    selectedClientId,
    setCreateError,
  ]);

  const handleSavePlan = useCallback(async () => {
    if (!loadedPlan) {
      return;
    }

    const saved = await savePlan();
    if (!saved) {
      return;
    }

    const snapshot = createSavedPlanSnapshot(saved);
    if (snapshot) {
      setLastSavedSnapshot(snapshot);
    }

    setSelectedPlanId(saved.id);
  }, [loadedPlan, savePlan, setLastSavedSnapshot, setSelectedPlanId]);

  const handleExportPlanPdf = useCallback(async (exportLocale: AppLocale) => {
    if (!loadedPlan) {
      return;
    }

    closeExportLanguageMenu();
    setExportError(null);
    setIsExporting(true);

    try {
      await exportPlanPdf({
        planTitle: loadedPlan.title,
        clientFullName: selectedClientFullName,
        planData: loadedPlan.planData,
        locale: exportLocale,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : errorExportPdfFailedMessage;
      setExportError(message);
    } finally {
      setIsExporting(false);
    }
  }, [
    closeExportLanguageMenu,
    errorExportPdfFailedMessage,
    loadedPlan,
    selectedClientFullName,
    setExportError,
  ]);

  return {
    isCreating,
    isExporting,
    handleCreatePlan,
    handleSavePlan,
    handleExportPlanPdf,
  };
}
