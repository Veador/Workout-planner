import type { RefObject } from "react";

import { type AppLocale, type LocaleMessages } from "@/lib/locale";
import type { ClientCatalogItem } from "@/lib/catalog-store";

import type { PlanSummary } from "../types";
import { ClientSelectControl } from "./client-select-control";
import { EditorActionButtons } from "./editor-action-buttons";
import { EditorErrorStack } from "./editor-error-stack";
import { PlanSelectControl } from "./plan-select-control";

type EditorControlsPanelProps = {
  editorMessages: LocaleMessages["editor"];
  locale: AppLocale;
  selectedClient: ClientCatalogItem | null;
  selectedClientId: string | null;
  selectedPlanId: string | null;
  hasLoadedPlan: boolean;
  sortedPlans: PlanSummary[];
  filteredClientOptions: ClientCatalogItem[];
  filteredPlanOptions: PlanSummary[];
  clientQuery: string;
  planQuery: string;
  isClientMenuOpen: boolean;
  isPlanMenuOpen: boolean;
  isClientCatalogLoading: boolean;
  isPlanLoading: boolean;
  isPlansLoading: boolean;
  isCreating: boolean;
  isSaving: boolean;
  isExporting: boolean;
  isExportLanguageMenuOpen: boolean;
  exportLanguageMenuRef: RefObject<HTMLDivElement | null>;
  clientCatalogError: string | null;
  exerciseCatalogError: string | null;
  plansError: string | null;
  createError: string | null;
  planError: string | null;
  saveError: string | null;
  exportError: string | null;
  onSetClientMenuOpen: (isOpen: boolean) => void;
  onSetPlanMenuOpen: (isOpen: boolean) => void;
  onToggleExportLanguageMenu: () => void;
  onClientQueryChange: (value: string) => void;
  onPlanQueryChange: (value: string) => void;
  onClientInputBlur: () => void;
  onPlanInputBlur: () => void;
  onClearSelectedClient: () => void;
  onClearSelectedPlan: () => void;
  onSelectClient: (client: ClientCatalogItem) => void;
  onSelectPlan: (plan: PlanSummary) => void;
  onCreatePlan: () => Promise<void> | void;
  onSavePlan: () => Promise<void> | void;
  onExportPlan: (locale: AppLocale) => Promise<void> | void;
};

export function EditorControlsPanel({
  editorMessages,
  locale,
  selectedClient,
  selectedClientId,
  selectedPlanId,
  hasLoadedPlan,
  sortedPlans,
  filteredClientOptions,
  filteredPlanOptions,
  clientQuery,
  planQuery,
  isClientMenuOpen,
  isPlanMenuOpen,
  isClientCatalogLoading,
  isPlanLoading,
  isPlansLoading,
  isCreating,
  isSaving,
  isExporting,
  isExportLanguageMenuOpen,
  exportLanguageMenuRef,
  clientCatalogError,
  exerciseCatalogError,
  plansError,
  createError,
  planError,
  saveError,
  exportError,
  onSetClientMenuOpen,
  onSetPlanMenuOpen,
  onToggleExportLanguageMenu,
  onClientQueryChange,
  onPlanQueryChange,
  onClientInputBlur,
  onPlanInputBlur,
  onClearSelectedClient,
  onClearSelectedPlan,
  onSelectClient,
  onSelectPlan,
  onCreatePlan,
  onSavePlan,
  onExportPlan,
}: EditorControlsPanelProps) {
  return (
    <section className="rounded-lg border border-border bg-card p-3 sm:p-5">
      <h2 className="text-lg font-semibold">{editorMessages.shellTitle}</h2>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <ClientSelectControl
          editorMessages={editorMessages}
          selectedClientId={selectedClientId}
          clientQuery={clientQuery}
          isClientMenuOpen={isClientMenuOpen}
          isClientCatalogLoading={isClientCatalogLoading}
          filteredClientOptions={filteredClientOptions}
          onSetClientMenuOpen={onSetClientMenuOpen}
          onClientQueryChange={onClientQueryChange}
          onClientInputBlur={onClientInputBlur}
          onClearSelectedClient={onClearSelectedClient}
          onSelectClient={onSelectClient}
        />

        {selectedClient && sortedPlans.length > 0 ? (
          <PlanSelectControl
            editorMessages={editorMessages}
            selectedPlanId={selectedPlanId}
            planQuery={planQuery}
            isPlanMenuOpen={isPlanMenuOpen}
            isPlanLoading={isPlanLoading}
            isPlansLoading={isPlansLoading}
            filteredPlanOptions={filteredPlanOptions}
            onSetPlanMenuOpen={onSetPlanMenuOpen}
            onPlanQueryChange={onPlanQueryChange}
            onPlanInputBlur={onPlanInputBlur}
            onClearSelectedPlan={onClearSelectedPlan}
            onSelectPlan={onSelectPlan}
          />
        ) : null}

        <EditorActionButtons
          editorMessages={editorMessages}
          locale={locale}
          hasSelectedClient={Boolean(selectedClient)}
          hasLoadedPlan={hasLoadedPlan}
          isCreating={isCreating}
          isSaving={isSaving}
          isExporting={isExporting}
          isExportLanguageMenuOpen={isExportLanguageMenuOpen}
          exportLanguageMenuRef={exportLanguageMenuRef}
          onCreatePlan={onCreatePlan}
          onSavePlan={onSavePlan}
          onToggleExportLanguageMenu={onToggleExportLanguageMenu}
          onExportPlan={onExportPlan}
        />
      </div>

      {selectedClient && !isPlansLoading && !plansError && sortedPlans.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{editorMessages.noSavedPlansYet}</p>
      ) : null}

      <EditorErrorStack
        errors={[
          clientCatalogError,
          exerciseCatalogError,
          plansError,
          createError,
          planError,
          saveError,
          exportError,
        ]}
      />
    </section>
  );
}
