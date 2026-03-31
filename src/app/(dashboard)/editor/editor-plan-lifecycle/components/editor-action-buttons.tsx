import { Check, ChevronDown } from "lucide-react";
import type { RefObject } from "react";

import { Button } from "@/components/ui/button";
import { type AppLocale, type LocaleMessages } from "@/lib/locale";

import {
  PDF_EXPORT_LOCALES,
  PDF_LANGUAGE_LABELS,
} from "../constants";

type EditorActionButtonsProps = {
  editorMessages: LocaleMessages["editor"];
  locale: AppLocale;
  hasSelectedClient: boolean;
  hasLoadedPlan: boolean;
  isCreating: boolean;
  isSaving: boolean;
  isExporting: boolean;
  isExportLanguageMenuOpen: boolean;
  exportLanguageMenuRef: RefObject<HTMLDivElement | null>;
  onCreatePlan: () => Promise<void> | void;
  onSavePlan: () => Promise<void> | void;
  onToggleExportLanguageMenu: () => void;
  onExportPlan: (locale: AppLocale) => Promise<void> | void;
};

export function EditorActionButtons({
  editorMessages,
  locale,
  hasSelectedClient,
  hasLoadedPlan,
  isCreating,
  isSaving,
  isExporting,
  isExportLanguageMenuOpen,
  exportLanguageMenuRef,
  onCreatePlan,
  onSavePlan,
  onToggleExportLanguageMenu,
  onExportPlan,
}: EditorActionButtonsProps) {
  return (
    <>
      {hasSelectedClient ? (
        <Button
          type="button"
          className="min-h-12"
          disabled={isCreating}
          onClick={() => void onCreatePlan()}
        >
          <span className="grid place-items-center">
            <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-nowrap">
              {editorMessages.newPlan}
            </span>
            <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-nowrap">
              {editorMessages.creatingPlan}
            </span>
            <span className="col-start-1 row-start-1 whitespace-nowrap">
              {isCreating ? editorMessages.creatingPlan : editorMessages.newPlan}
            </span>
          </span>
        </Button>
      ) : null}

      {hasLoadedPlan ? (
        <Button type="button" className="min-h-12" disabled={isSaving} onClick={() => void onSavePlan()}>
          <span className="grid place-items-center">
            <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-nowrap">
              {editorMessages.savePlan}
            </span>
            <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-nowrap">
              {editorMessages.savingPlan}
            </span>
            <span className="col-start-1 row-start-1 whitespace-nowrap">
              {isSaving ? editorMessages.savingPlan : editorMessages.savePlan}
            </span>
          </span>
        </Button>
      ) : null}

      {hasLoadedPlan ? (
        <div className="relative" ref={exportLanguageMenuRef}>
          <Button
            type="button"
            variant="outline"
            className="min-h-12"
            disabled={isSaving || isExporting}
            aria-haspopup="menu"
            aria-expanded={isExportLanguageMenuOpen}
            onClick={onToggleExportLanguageMenu}
          >
            <span className="grid place-items-center">
              <span
                aria-hidden
                className="invisible col-start-1 row-start-1 inline-flex items-center whitespace-nowrap"
              >
                {editorMessages.exportPdf}
                <ChevronDown className="ml-2 h-4 w-4" aria-hidden="true" />
              </span>
              <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-nowrap">
                {editorMessages.exportingPdf}
              </span>
              <span className="col-start-1 row-start-1 inline-flex items-center whitespace-nowrap">
                {isExporting ? editorMessages.exportingPdf : editorMessages.exportPdf}
                <ChevronDown
                  className={`ml-2 h-4 w-4 ${isExporting ? "invisible" : ""}`}
                  aria-hidden="true"
                />
              </span>
            </span>
          </Button>

          {isExportLanguageMenuOpen ? (
            <div
              role="menu"
              aria-label={editorMessages.exportPdf}
              className="absolute right-0 top-full z-40 mt-2 w-full min-w-[120px] rounded-md border border-border bg-card p-1 shadow-md"
            >
              {PDF_EXPORT_LOCALES.map((exportLocale) => (
                <button
                  key={exportLocale}
                  type="button"
                  role="menuitem"
                  className="flex min-h-11 w-full items-center justify-between rounded-sm px-3 text-left text-base hover:bg-muted"
                  onClick={() => void onExportPlan(exportLocale)}
                >
                  <span>{PDF_LANGUAGE_LABELS[exportLocale]}</span>
                  {exportLocale === locale ? (
                    <Check className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
