import type { PlanRow } from "@/lib/editor-model";
import { type LocaleMessages } from "@/lib/locale";
import type { ExerciseCatalogItem } from "@/lib/catalog-store";
import { cn } from "@/lib/utils";

import {
  EDITOR_TABLE_MIN_WIDTH_PX,
  TABLE_ACTIONS_WIDTH_REM,
  TABLE_COLUMN_CONFIG,
  TABLE_COLUMN_MIN_WIDTH_REM,
} from "../constants";
import type {
  EditorDragState,
  OnRowFieldChange,
} from "../types";
import { ExerciseNameInput } from "./exercise-name-input";
import { PlanSectionTable } from "./plan-section-table";

type WarmupSectionTableProps = {
  editorMessages: LocaleMessages["editor"];
  rows: PlanRow[];
  exerciseCatalog: ExerciseCatalogItem[];
  onFieldChange: OnRowFieldChange;
  onSelectExercise: (rowId: string, exercise: ExerciseCatalogItem) => void;
  dragState: EditorDragState;
  onNameFocus: (rowId: string) => void;
  onNameBlur: () => void;
  onUnlinkSet: (rowId: string) => void;
  onUngroupSet: (groupId: string) => void;
  onDeleteSet: (groupId: string) => void;
  onInsertBelow: (rowId: string) => void;
  onDeleteRow: (rowId: string) => void;
};

type WarmupColumnKey = keyof typeof TABLE_COLUMN_CONFIG.warmup;

export function WarmupSectionTable({
  editorMessages,
  rows,
  exerciseCatalog,
  onFieldChange,
  onSelectExercise,
  dragState,
  onNameFocus,
  onNameBlur,
  onUnlinkSet,
  onUngroupSet,
  onDeleteSet,
  onInsertBelow,
  onDeleteRow,
}: WarmupSectionTableProps) {
  return (
    <PlanSectionTable<WarmupColumnKey>
      section="warmup"
      sectionTitle={editorMessages.warmupSection}
      rows={rows}
      tableMinWidthPx={EDITOR_TABLE_MIN_WIDTH_PX.warmup}
      actionsWidthRem={TABLE_ACTIONS_WIDTH_REM}
      columnWeights={TABLE_COLUMN_CONFIG.warmup}
      columnMinWidthRem={TABLE_COLUMN_MIN_WIDTH_REM.warmup}
      columnCount={4}
      editorMessages={editorMessages}
      dragState={dragState}
      onUnlinkSet={onUnlinkSet}
      onUngroupSet={onUngroupSet}
      onDeleteSet={onDeleteSet}
      onInsertBelow={onInsertBelow}
      onDeleteRow={onDeleteRow}
      renderColumnHeaders={(columns) => (
        <>
          <th style={columns.exercise} className="px-2 py-2 font-medium">
            {editorMessages.tableExercise}
          </th>
          <th style={columns.reps} className="px-2 py-2 font-medium">
            {editorMessages.tableReps}
          </th>
          <th style={columns.video} className="px-2 py-2 font-medium">
            {editorMessages.tableVideoLink}
          </th>
        </>
      )}
      renderGroupHeaderCells={({
        groupLabel,
        groupHeaderIndicatorClass,
        groupHeaderMergeActive,
      }) => (
        <td
          colSpan={3}
          className={cn(
            "border-t border-border bg-muted/25 px-2.5 py-2 sm:px-3",
            groupHeaderIndicatorClass,
            groupHeaderMergeActive && "bg-primary/15",
          )}
        >
          <span className="text-sm font-semibold tracking-wide">{groupLabel}</span>
        </td>
      )}
      renderRowCells={({
        row,
        rowCellIndicatorClass,
        rowGroupMeta,
        isGroupedRow,
        isGroupedNonTopRow,
        columns,
      }) => (
        <>
          <td
            style={columns.exercise}
            className={cn(
              "relative border-t border-border py-2 pl-1.5 pr-2 min-w-0 sm:pl-2",
              isGroupedRow && "bg-muted/[0.08]",
              rowGroupMeta?.isTop && "border-t-0",
              isGroupedNonTopRow && "border-t-0",
              rowCellIndicatorClass,
            )}
          >
            <div className={cn("min-w-0", isGroupedRow && "ml-1 sm:ml-1.5")}>
              <ExerciseNameInput
                value={row.name}
                exercises={exerciseCatalog}
                onChange={(value) => onFieldChange("warmup", row.rowId, "name", value)}
                onSelectExercise={(exercise) => onSelectExercise(row.rowId, exercise)}
                onInputFocus={() => onNameFocus(row.rowId)}
                onInputBlur={onNameBlur}
                placeholder={editorMessages.exerciseNamePlaceholder}
                editLabel={editorMessages.srEditExerciseName}
              />
            </div>
          </td>
          <td
            style={columns.reps}
            className={cn(
              "border-t border-border p-2 min-w-0",
              isGroupedRow && "bg-muted/[0.08]",
              rowGroupMeta?.isTop && "border-t-0",
              isGroupedNonTopRow && "border-t-0",
              rowCellIndicatorClass,
            )}
          >
            <input
              value={row.reps}
              onChange={(event) =>
                onFieldChange("warmup", row.rowId, "reps", event.target.value)
              }
              className="h-11 w-full rounded-md border border-border bg-background px-3 text-base"
              placeholder={editorMessages.repsOrDurationPlaceholder}
            />
          </td>
          <td
            style={columns.video}
            className={cn(
              "border-t border-border p-2 min-w-0",
              isGroupedRow && "bg-muted/[0.08]",
              rowGroupMeta?.isTop && "border-t-0",
              isGroupedNonTopRow && "border-t-0",
              rowCellIndicatorClass,
            )}
          >
            <input
              value={row.videoUrl}
              onChange={(event) =>
                onFieldChange("warmup", row.rowId, "videoUrl", event.target.value)
              }
              className="h-11 w-full rounded-md border border-border bg-background px-3 text-base"
              placeholder={editorMessages.videoLinkPlaceholder}
            />
          </td>
        </>
      )}
    />
  );
}
