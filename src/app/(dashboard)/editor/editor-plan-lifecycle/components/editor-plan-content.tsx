import type { EditorPlanDocument, PlanSectionKey } from "@/lib/editor-model";
import { type LocaleMessages } from "@/lib/locale";
import type { ExerciseCatalogItem } from "@/lib/catalog-store";

import type {
  EditorDragState,
  OnRowFieldChange,
} from "../types";
import {
  WarmupSectionTable,
  WorkoutSectionTable,
} from "./section-tables";

type EditorPlanContentProps = {
  loadedPlan: EditorPlanDocument;
  selectedClientFullName: string;
  editorMessages: LocaleMessages["editor"];
  exerciseCatalog: ExerciseCatalogItem[];
  dragState: EditorDragState;
  onFieldChange: OnRowFieldChange;
  onGroupSetChange: (groupId: string, groupSet: number) => void;
  onSelectExercise: (
    section: PlanSectionKey,
    rowId: string,
    exercise: ExerciseCatalogItem,
  ) => void;
  onNameFocus: (section: PlanSectionKey, rowId: string) => void;
  onNameBlur: () => void;
  onUnlinkSet: (section: PlanSectionKey, rowId: string) => void;
  onUngroupSet: (section: PlanSectionKey, groupId: string) => void;
  onDeleteSet: (section: PlanSectionKey, groupId: string) => void;
  onInsertBelow: (section: PlanSectionKey, rowId: string) => void;
  onDeleteRow: (section: PlanSectionKey, rowId: string) => void;
};

export function EditorPlanContent({
  loadedPlan,
  selectedClientFullName,
  editorMessages,
  exerciseCatalog,
  dragState,
  onFieldChange,
  onGroupSetChange,
  onSelectExercise,
  onNameFocus,
  onNameBlur,
  onUnlinkSet,
  onUngroupSet,
  onDeleteSet,
  onInsertBelow,
  onDeleteRow,
}: EditorPlanContentProps) {
  return (
    <section className="space-y-4">
      <header className="rounded-lg border border-border bg-card px-3 py-3 sm:px-4">
        <h2 className="truncate text-lg font-semibold">{loadedPlan.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{selectedClientFullName}</p>
      </header>

      <WarmupSectionTable
        editorMessages={editorMessages}
        rows={loadedPlan.planData.warmup}
        exerciseCatalog={exerciseCatalog}
        onFieldChange={onFieldChange}
        onSelectExercise={(rowId, exercise) => onSelectExercise("warmup", rowId, exercise)}
        dragState={dragState}
        onNameFocus={(rowId) => onNameFocus("warmup", rowId)}
        onNameBlur={onNameBlur}
        onUnlinkSet={(rowId) => onUnlinkSet("warmup", rowId)}
        onUngroupSet={(groupId) => onUngroupSet("warmup", groupId)}
        onDeleteSet={(groupId) => onDeleteSet("warmup", groupId)}
        onInsertBelow={(rowId) => onInsertBelow("warmup", rowId)}
        onDeleteRow={(rowId) => onDeleteRow("warmup", rowId)}
      />
      <WorkoutSectionTable
        editorMessages={editorMessages}
        rows={loadedPlan.planData.workout}
        setMeta={loadedPlan.planData.setMeta}
        exerciseCatalog={exerciseCatalog}
        onFieldChange={onFieldChange}
        onGroupSetChange={onGroupSetChange}
        onSelectExercise={(rowId, exercise) => onSelectExercise("workout", rowId, exercise)}
        dragState={dragState}
        onNameFocus={(rowId) => onNameFocus("workout", rowId)}
        onNameBlur={onNameBlur}
        onUnlinkSet={(rowId) => onUnlinkSet("workout", rowId)}
        onUngroupSet={(groupId) => onUngroupSet("workout", groupId)}
        onDeleteSet={(groupId) => onDeleteSet("workout", groupId)}
        onInsertBelow={(rowId) => onInsertBelow("workout", rowId)}
        onDeleteRow={(rowId) => onDeleteRow("workout", rowId)}
      />
    </section>
  );
}
