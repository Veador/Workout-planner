import { ChevronDown, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { type LocaleMessages } from "@/lib/locale";

import type { PlanSummary } from "../types";

type PlanSelectControlProps = {
  editorMessages: LocaleMessages["editor"];
  selectedPlanId: string | null;
  planQuery: string;
  isPlanMenuOpen: boolean;
  isPlanLoading: boolean;
  isPlansLoading: boolean;
  filteredPlanOptions: PlanSummary[];
  onSetPlanMenuOpen: (isOpen: boolean) => void;
  onPlanQueryChange: (value: string) => void;
  onPlanInputBlur: () => void;
  onClearSelectedPlan: () => void;
  onSelectPlan: (plan: PlanSummary) => void;
};

export function PlanSelectControl({
  editorMessages,
  selectedPlanId,
  planQuery,
  isPlanMenuOpen,
  isPlanLoading,
  isPlansLoading,
  filteredPlanOptions,
  onSetPlanMenuOpen,
  onPlanQueryChange,
  onPlanInputBlur,
  onClearSelectedPlan,
  onSelectPlan,
}: PlanSelectControlProps) {
  return (
    <label className="min-w-[240px] flex-1 space-y-1">
      <span className="text-sm font-medium">{editorMessages.existingPlanLabel}</span>
      <div className="relative">
        <input
          value={planQuery}
          onChange={(event) => onPlanQueryChange(event.target.value)}
          onFocus={() => onSetPlanMenuOpen(true)}
          onBlur={onPlanInputBlur}
          className="min-h-12 w-full rounded-md border border-border bg-background px-4 pr-12 text-base"
          placeholder={
            isPlansLoading ? editorMessages.planPlaceholderLoading : editorMessages.planPlaceholderSelect
          }
          disabled={isPlanLoading || isPlansLoading}
        />

        {selectedPlanId ? (
          <Button
            type="button"
            variant="ghost"
            className="absolute right-1 top-1/2 h-10 w-10 -translate-y-1/2 p-0"
            onClick={onClearSelectedPlan}
          >
            <span className="sr-only">{editorMessages.planClearSr}</span>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
        )}

        {isPlanMenuOpen ? (
          <ul className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-card shadow-md">
            {filteredPlanOptions.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted-foreground">{editorMessages.noMatchingPlans}</li>
            ) : (
              filteredPlanOptions.map((plan) => {
                const isActive = plan.id === selectedPlanId;

                return (
                  <li key={plan.id}>
                    <button
                      type="button"
                      className="flex h-11 w-full items-center px-3 text-left text-base hover:bg-muted"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        onSelectPlan(plan);
                      }}
                    >
                      <span className={isActive ? "font-medium" : ""}>{plan.title}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        ) : null}
      </div>
    </label>
  );
}
