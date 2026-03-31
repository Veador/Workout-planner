import { useCallback, useMemo } from "react";

import type { PlanSectionKey } from "@/lib/editor-model";
import type { ExerciseCatalogItem } from "@/lib/catalog-store";

export type EditorRowActions = {
  insertBelow: (section: PlanSectionKey, rowId: string) => void;
  nameFocus: (section: PlanSectionKey, rowId: string) => void;
  nameBlur: () => void;
  unlinkSet: (section: PlanSectionKey, rowId: string) => void;
  ungroupSet: (section: PlanSectionKey, groupId: string) => void;
  deleteSet: (section: PlanSectionKey, groupId: string) => void;
  deleteRow: (section: PlanSectionKey, rowId: string) => void;
  selectExercise: (section: PlanSectionKey, rowId: string, exercise: ExerciseCatalogItem) => void;
};

export type EditorRowActionName = keyof EditorRowActions;

type UseEditorRowActionsParams = {
  ensureRowVisibility: (section: PlanSectionKey, rowId: string, behavior?: ScrollBehavior) => void;
  ensureInsertedRowVisibility: (
    section: PlanSectionKey,
    rowId: string,
    behavior?: ScrollBehavior,
  ) => void;
  insertRowBelow: (section: PlanSectionKey, rowId: string) => string | null;
  unlinkSetByRow: (section: PlanSectionKey, rowId: string) => void;
  ungroupSetByGroupId: (section: PlanSectionKey, groupId: string) => void;
  deleteSetByGroupId: (section: PlanSectionKey, groupId: string) => void;
  deleteRow: (section: PlanSectionKey, rowId: string) => void;
  applyExerciseSnapshotToRow: (
    section: PlanSectionKey,
    rowId: string,
    exercise: ExerciseCatalogItem,
  ) => void;
};

type PickRowActions = <K extends EditorRowActionName>(
  actionNames: readonly K[],
) => Pick<EditorRowActions, K>;

function pickEditorRowActions<K extends EditorRowActionName>(
  actions: EditorRowActions,
  actionNames: readonly K[],
): Pick<EditorRowActions, K> {
  const pickedActions = {} as Pick<EditorRowActions, K>;

  for (const actionName of actionNames) {
    pickedActions[actionName] = actions[actionName];
  }

  return pickedActions;
}

export function useEditorRowActions({
  ensureRowVisibility,
  ensureInsertedRowVisibility,
  insertRowBelow,
  unlinkSetByRow,
  ungroupSetByGroupId,
  deleteSetByGroupId,
  deleteRow,
  applyExerciseSnapshotToRow,
}: UseEditorRowActionsParams) {
  const actions = useMemo<EditorRowActions>(
    () => ({
      insertBelow: (section, rowId) => {
        const insertedRowId = insertRowBelow(section, rowId);
        if (insertedRowId) {
          ensureInsertedRowVisibility(section, insertedRowId, "smooth");
        }
      },
      nameFocus: (section, rowId) => {
        ensureRowVisibility(section, rowId, "smooth");
      },
      nameBlur: () => {},
      unlinkSet: (section, rowId) => {
        unlinkSetByRow(section, rowId);
      },
      ungroupSet: (section, groupId) => {
        ungroupSetByGroupId(section, groupId);
      },
      deleteSet: (section, groupId) => {
        deleteSetByGroupId(section, groupId);
      },
      deleteRow: (section, rowId) => {
        deleteRow(section, rowId);
      },
      selectExercise: (section, rowId, exercise) => {
        applyExerciseSnapshotToRow(section, rowId, exercise);
      },
    }),
    [
      applyExerciseSnapshotToRow,
      deleteRow,
      deleteSetByGroupId,
      ensureRowVisibility,
      ensureInsertedRowVisibility,
      insertRowBelow,
      unlinkSetByRow,
      ungroupSetByGroupId,
    ],
  );

  const pickActions = useCallback<PickRowActions>(
    (actionNames) => pickEditorRowActions(actions, actionNames),
    [actions],
  );

  return {
    actions,
    pickActions,
  };
}
