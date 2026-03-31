"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DndContext } from "@dnd-kit/core";

import { useLocale } from "@/components/providers/locale-provider";
import type { PlanSectionKey } from "@/lib/editor-model";
import { usePlanEditorStore } from "@/lib/plan-editor-store";
import { useCatalogStore } from "@/lib/catalog-store";

import {
  serializeCurrentPlanData,
  sortExercisesForSuggestions,
} from "./editor-plan-lifecycle/helpers";
import {
  getEditorRowSelector,
} from "./editor-plan-lifecycle/row-block-utils";
import type { SavedPlanSnapshot } from "./editor-plan-lifecycle/types";
import { EditorControlsPanel } from "./editor-plan-lifecycle/components/editor-controls-panel";
import { EditorPlanContent } from "./editor-plan-lifecycle/components/editor-plan-content";
import { PlanDndDragOverlay } from "./editor-plan-lifecycle/components/plan-dnd-drag-overlay";
import { UnsavedChangesModal } from "./editor-plan-lifecycle/components/unsaved-changes-modal";
import { useEditorDnD } from "./editor-plan-lifecycle/hooks/use-editor-dnd";
import { useEditorPlanSelection } from "./editor-plan-lifecycle/hooks/use-editor-plan-selection";
import { useEditorRowActions } from "./editor-plan-lifecycle/hooks/use-editor-row-actions";
import { usePlanCommands } from "./editor-plan-lifecycle/hooks/use-plan-commands";
import { useUnsavedChangesGuard } from "./editor-plan-lifecycle/hooks/use-unsaved-changes-guard";

export function EditorPlanLifecycle() {
  const { locale, messages } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clients = useCatalogStore((state) => state.clientCatalog);
  const exerciseCatalog = useCatalogStore((state) => state.exerciseCatalog);
  const selectedClientId = useCatalogStore((state) => state.selectedClientId);
  const selectedPlanId = useCatalogStore((state) => state.selectedPlanId);
  const setSelectedClientId = useCatalogStore((state) => state.setSelectedClientId);
  const setSelectedPlanId = useCatalogStore((state) => state.setSelectedPlanId);
  const isClientCatalogLoading = useCatalogStore((state) => state.isClientCatalogLoading);
  const clientCatalogError = useCatalogStore((state) => state.clientCatalogError);
  const exerciseCatalogError = useCatalogStore((state) => state.exerciseCatalogError);
  const loadClientCatalog = useCatalogStore((state) => state.loadClientCatalog);
  const loadExerciseCatalog = useCatalogStore((state) => state.loadExerciseCatalog);
  const upsertClientCatalogItem = useCatalogStore((state) => state.upsertClientCatalogItem);

  const loadedPlan = usePlanEditorStore((state) => state.document);
  const isPlanLoading = usePlanEditorStore((state) => state.isLoading);
  const planError = usePlanEditorStore((state) => state.loadError);
  const setPlanError = usePlanEditorStore((state) => state.setLoadError);
  const clearLoadedPlan = usePlanEditorStore((state) => state.clearDocument);
  const hydratePlan = usePlanEditorStore((state) => state.hydrateDocument);
  const loadPlan = usePlanEditorStore((state) => state.loadPlan);
  const savePlan = usePlanEditorStore((state) => state.savePlan);
  const isSaving = usePlanEditorStore((state) => state.isSaving);
  const saveError = usePlanEditorStore((state) => state.saveError);
  const setSaveError = usePlanEditorStore((state) => state.setSaveError);
  const updateRowField = usePlanEditorStore((state) => state.updateRowField);
  const updateGroupSet = usePlanEditorStore((state) => state.updateGroupSet);
  const applyExerciseSnapshotToRow = usePlanEditorStore((state) => state.applyExerciseSnapshotToRow);
  const unlinkSetByRow = usePlanEditorStore((state) => state.unlinkSetByRow);
  const ungroupSetByGroupId = usePlanEditorStore((state) => state.ungroupSetByGroupId);
  const deleteSetByGroupId = usePlanEditorStore((state) => state.deleteSetByGroupId);
  const insertRowBelow = usePlanEditorStore((state) => state.insertRowBelow);
  const deleteRow = usePlanEditorStore((state) => state.deleteRow);
  const applyDropIntent = usePlanEditorStore((state) => state.applyDropIntent);

  const [createError, setCreateError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [isExportLanguageMenuOpen, setIsExportLanguageMenuOpen] = useState(false);
  const exportLanguageMenuRef = useRef<HTMLDivElement | null>(null);

  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<SavedPlanSnapshot | null>(null);

  const currentEditorHref = useMemo(() => {
    const queryString = searchParams.toString();
    return queryString ? `${pathname}?${queryString}` : pathname;
  }, [pathname, searchParams]);

  const currentPlanDataSignature = useMemo(
    () => (loadedPlan ? serializeCurrentPlanData(loadedPlan) : null),
    [loadedPlan],
  );

  const {
    editorDragState,
    overlayPreview,
    dndContext,
  } = useEditorDnD({
    loadedPlan,
    groupTitlePrefix: messages.editor.groupTitlePrefix,
    applyDropIntent,
  });

  const ensureRowVisibility = useCallback(
    (section: PlanSectionKey, rowId: string, behavior: ScrollBehavior = "smooth") => {
      const selector = getEditorRowSelector(section, rowId);

      window.requestAnimationFrame(() => {
        const rowElement = document.querySelector<HTMLElement>(selector);
        if (!rowElement) {
          return;
        }

        rowElement.scrollIntoView({
          behavior,
          block: "nearest",
          inline: "nearest",
        });
      });
    },
    [],
  );

  const ensureInsertedRowVisibility = useCallback(
    (section: PlanSectionKey, rowId: string, behavior: ScrollBehavior = "smooth") => {
      const selector = getEditorRowSelector(section, rowId);
      const viewportBottomPaddingPx = 8;

      window.requestAnimationFrame(() => {
        const rowElement = document.querySelector<HTMLElement>(selector);
        if (!rowElement) {
          return;
        }

        const rowRect = rowElement.getBoundingClientRect();
        const visibleViewportBottom = window.innerHeight - viewportBottomPaddingPx;
        const overflowBelow = rowRect.bottom - visibleViewportBottom;

        if (overflowBelow <= 0) {
          return;
        }

        window.scrollBy({
          top: overflowBelow,
          behavior,
        });
      });
    },
    [],
  );

  const {
    isUnsavedChangesModalOpen,
    isGuardActionPending,
    stayOnPageButtonRef,
    runGuardedAction,
    handleStayOnPage,
    handleLeaveWithoutSaving,
    handleSaveAndLeave,
  } = useUnsavedChangesGuard({
    loadedPlan,
    currentPlanDataSignature,
    lastSavedSnapshot,
    setLastSavedSnapshot,
    hydratePlan,
    setSelectedPlanId,
    setSaveError,
    setPlanError,
    setExportError,
    savePlan,
    pathname,
    currentEditorHref,
    pushRoute: router.push,
  });

  const {
    selectedClient,
    sortedPlans,
    filteredClientOptions,
    filteredPlanOptions,
    clientQuery,
    planQuery,
    isClientMenuOpen,
    isPlanMenuOpen,
    isPlansLoading,
    plansError,
    setIsClientMenuOpen,
    setIsPlanMenuOpen,
    handleClientQueryChange,
    handlePlanQueryChange,
    handleClientInputBlur,
    handlePlanInputBlur,
    clearSelectedClient,
    clearSelectedPlan,
    selectClient,
    selectPlan,
    upsertPlanSummary,
  } = useEditorPlanSelection({
    clients,
    selectedClientId,
    selectedPlanId,
    setSelectedClientId,
    setSelectedPlanId,
    clearLoadedPlan,
    loadPlan,
    runGuardedAction,
    setCreateError,
    setPlanError,
    setSaveError,
    setExportError,
    unexpectedApiErrorMessage: messages.common.unexpectedApiError,
    errorLoadPlansFailedMessage: messages.editor.errorLoadPlansFailed,
    errorSelectClientBeforeOpenMessage: messages.editor.errorSelectClientBeforeOpen,
  });

  const closeExportLanguageMenu = useCallback(() => {
    setIsExportLanguageMenuOpen(false);
  }, []);

  const {
    isCreating,
    isExporting,
    handleCreatePlan,
    handleSavePlan,
    handleExportPlanPdf,
  } = usePlanCommands({
    selectedClientId,
    selectedClientFullName: selectedClient?.fullName ?? "",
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
    errorSelectClientBeforeCreateMessage: messages.editor.errorSelectClientBeforeCreate,
    unexpectedApiErrorMessage: messages.common.unexpectedApiError,
    errorCreatePlanFailedMessage: messages.editor.errorCreatePlanFailed,
    errorExportPdfFailedMessage: messages.editor.errorExportPdfFailed,
  });

  const { pickActions: pickRowActions } = useEditorRowActions({
    ensureRowVisibility,
    ensureInsertedRowVisibility,
    insertRowBelow,
    unlinkSetByRow,
    ungroupSetByGroupId,
    deleteSetByGroupId,
    deleteRow,
    applyExerciseSnapshotToRow,
  });

  const {
    insertBelow: handleInsertBelow,
    nameFocus: handleNameFocus,
    nameBlur: handleNameBlur,
    unlinkSet: handleUnlinkSet,
    ungroupSet: handleUngroupSet,
    deleteSet: handleDeleteSet,
    deleteRow: handleDeleteRow,
    selectExercise: handleExerciseSelect,
  } = pickRowActions([
    "insertBelow",
    "nameFocus",
    "nameBlur",
    "unlinkSet",
    "ungroupSet",
    "deleteSet",
    "deleteRow",
    "selectExercise",
  ] as const);

  const sortedExerciseOptions = useMemo(
    () => sortExercisesForSuggestions(exerciseCatalog),
    [exerciseCatalog],
  );

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!exportLanguageMenuRef.current?.contains(event.target as Node)) {
        setIsExportLanguageMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsExportLanguageMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    void loadClientCatalog();
  }, [loadClientCatalog]);

  useEffect(() => {
    void loadExerciseCatalog();
  }, [loadExerciseCatalog]);

  useEffect(() => {
    if (!loadedPlan) {
      setIsExportLanguageMenuOpen(false);
    }
  }, [loadedPlan]);

  const handleToggleExportLanguageMenu = useCallback(() => {
    setIsExportLanguageMenuOpen((current) => !current);
  }, []);

  return (
    <div className="space-y-5 pb-[max(env(safe-area-inset-bottom),7rem)]">
      <EditorControlsPanel
        editorMessages={messages.editor}
        locale={locale}
        selectedClient={selectedClient}
        selectedClientId={selectedClientId}
        selectedPlanId={selectedPlanId}
        hasLoadedPlan={Boolean(loadedPlan)}
        sortedPlans={sortedPlans}
        filteredClientOptions={filteredClientOptions}
        filteredPlanOptions={filteredPlanOptions}
        clientQuery={clientQuery}
        planQuery={planQuery}
        isClientMenuOpen={isClientMenuOpen}
        isPlanMenuOpen={isPlanMenuOpen}
        isClientCatalogLoading={isClientCatalogLoading}
        isPlanLoading={isPlanLoading}
        isPlansLoading={isPlansLoading}
        isCreating={isCreating}
        isSaving={isSaving}
        isExporting={isExporting}
        isExportLanguageMenuOpen={isExportLanguageMenuOpen}
        exportLanguageMenuRef={exportLanguageMenuRef}
        clientCatalogError={clientCatalogError}
        exerciseCatalogError={exerciseCatalogError}
        plansError={plansError}
        createError={createError}
        planError={planError}
        saveError={saveError}
        exportError={exportError}
        onSetClientMenuOpen={setIsClientMenuOpen}
        onSetPlanMenuOpen={setIsPlanMenuOpen}
        onToggleExportLanguageMenu={handleToggleExportLanguageMenu}
        onClientQueryChange={handleClientQueryChange}
        onPlanQueryChange={handlePlanQueryChange}
        onClientInputBlur={handleClientInputBlur}
        onPlanInputBlur={handlePlanInputBlur}
        onClearSelectedClient={clearSelectedClient}
        onClearSelectedPlan={clearSelectedPlan}
        onSelectClient={selectClient}
        onSelectPlan={selectPlan}
        onCreatePlan={handleCreatePlan}
        onSavePlan={handleSavePlan}
        onExportPlan={handleExportPlanPdf}
      />

      {!loadedPlan ? (
        <div className="rounded-lg border border-dashed border-border bg-card px-3 py-6 text-sm text-muted-foreground sm:px-4">
          {messages.editor.emptyStatePrompt}
        </div>
      ) : (
        <DndContext {...dndContext}>
          <EditorPlanContent
            loadedPlan={loadedPlan}
            selectedClientFullName={selectedClient?.fullName ?? ""}
            editorMessages={messages.editor}
            exerciseCatalog={sortedExerciseOptions}
            dragState={editorDragState}
            onFieldChange={updateRowField}
            onGroupSetChange={updateGroupSet}
            onSelectExercise={handleExerciseSelect}
            onNameFocus={handleNameFocus}
            onNameBlur={handleNameBlur}
            onUnlinkSet={handleUnlinkSet}
            onUngroupSet={handleUngroupSet}
            onDeleteSet={handleDeleteSet}
            onInsertBelow={handleInsertBelow}
            onDeleteRow={handleDeleteRow}
          />
          <PlanDndDragOverlay
            preview={overlayPreview}
            editorMessages={messages.editor}
          />
        </DndContext>
      )}

      <UnsavedChangesModal
        isOpen={isUnsavedChangesModalOpen}
        isGuardActionPending={isGuardActionPending}
        stayOnPageButtonRef={stayOnPageButtonRef}
        editorMessages={messages.editor}
        commonMessages={messages.common}
        onStayOnPage={handleStayOnPage}
        onLeaveWithoutSaving={handleLeaveWithoutSaving}
        onSaveAndLeave={handleSaveAndLeave}
      />
    </div>
  );
}
