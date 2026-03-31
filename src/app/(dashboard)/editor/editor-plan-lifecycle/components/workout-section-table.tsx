import { RestTimeInput } from "@/components/forms/rest-time-input";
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

type WorkoutSectionTableProps = {
  editorMessages: LocaleMessages["editor"];
  rows: PlanRow[];
  setMeta: Record<string, { groupSet: number; restTimeSeconds: number }>;
  exerciseCatalog: ExerciseCatalogItem[];
  onFieldChange: OnRowFieldChange;
  onGroupSetChange: (groupId: string, groupSet: number) => void;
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

type WorkoutColumnKey = keyof typeof TABLE_COLUMN_CONFIG.workout;

export function WorkoutSectionTable({
  editorMessages,
  rows,
  setMeta,
  exerciseCatalog,
  onFieldChange,
  onGroupSetChange,
  onSelectExercise,
  dragState,
  onNameFocus,
  onNameBlur,
  onUnlinkSet,
  onUngroupSet,
  onDeleteSet,
  onInsertBelow,
  onDeleteRow,
}: WorkoutSectionTableProps) {
  return (
    <PlanSectionTable<WorkoutColumnKey>
      section="workout"
      sectionTitle={editorMessages.workoutSection}
      rows={rows}
      tableMinWidthPx={EDITOR_TABLE_MIN_WIDTH_PX.workout}
      actionsWidthRem={TABLE_ACTIONS_WIDTH_REM}
      columnWeights={TABLE_COLUMN_CONFIG.workout}
      columnMinWidthRem={TABLE_COLUMN_MIN_WIDTH_REM.workout}
      columnCount={7}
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
          <th style={columns.sets} className="px-2 py-2 font-medium">
            {editorMessages.tableSets}
          </th>
          <th style={columns.restTime} className="px-2 py-2 font-medium">
            {editorMessages.tableRestTimeSeconds}
          </th>
          <th style={columns.additionalInfo} className="px-2 py-2 font-medium">
            {editorMessages.tableAdditionalInfo}
          </th>
          <th style={columns.video} className="px-2 py-2 font-medium">
            {editorMessages.tableVideoLink}
          </th>
        </>
      )}
      renderGroupHeaderCells={({
        block,
        groupId,
        groupLabel,
        groupHeaderIndicatorClass,
        groupHeaderMergeActive,
        columns,
      }) => {
        const blockGroupSet = setMeta[groupId]?.groupSet ?? 1;
        const blockGroupRestTimeSeconds = setMeta[groupId]?.restTimeSeconds ?? 0;

        return (
          <>
            <td
              style={columns.exercise}
              className={cn(
                "border-t border-border bg-muted/25 px-2.5 py-2 sm:px-3",
                groupHeaderIndicatorClass,
                groupHeaderMergeActive && "bg-primary/15",
              )}
            >
              <span className="text-sm font-semibold tracking-wide">{groupLabel}</span>
            </td>
            <td
              style={columns.reps}
              className={cn(
                "border-t border-border bg-muted/25 p-2",
                groupHeaderIndicatorClass,
                groupHeaderMergeActive && "bg-primary/15",
              )}
            />
            <td
              style={columns.sets}
              className={cn(
                "border-t border-border bg-muted/25 p-2 min-w-0",
                groupHeaderIndicatorClass,
                groupHeaderMergeActive && "bg-primary/15",
              )}
            >
              <RestTimeInput
                value={blockGroupSet}
                minimum={1}
                onValueChange={(groupSet) =>
                  onGroupSetChange(groupId, groupSet)
                }
                className="h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={editorMessages.setCountPlaceholder}
              />
            </td>
            <td
              style={columns.restTime}
              className={cn(
                "border-t border-border bg-muted/25 p-2 min-w-0",
                groupHeaderIndicatorClass,
                groupHeaderMergeActive && "bg-primary/15",
              )}
            >
              <RestTimeInput
                value={blockGroupRestTimeSeconds}
                onValueChange={(restTimeSeconds) =>
                  onFieldChange(
                    "workout",
                    block.rows[0]?.rowId ?? "",
                    "restTimeSeconds",
                    restTimeSeconds,
                  )
                }
                className="h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={editorMessages.restTimePlaceholder}
              />
            </td>
            <td
              style={columns.additionalInfo}
              className={cn(
                "border-t border-border bg-muted/25 p-2",
                groupHeaderIndicatorClass,
                groupHeaderMergeActive && "bg-primary/15",
              )}
            />
            <td
              style={columns.video}
              className={cn(
                "border-t border-border bg-muted/25 p-2",
                groupHeaderIndicatorClass,
                groupHeaderMergeActive && "bg-primary/15",
              )}
            />
          </>
        );
      }}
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
                onChange={(value) => onFieldChange("workout", row.rowId, "name", value)}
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
                onFieldChange("workout", row.rowId, "reps", event.target.value)
              }
              className="h-11 w-full rounded-md border border-border bg-background px-3 text-base"
              placeholder={editorMessages.repsPlaceholder}
            />
          </td>
          <td
            style={columns.sets}
            className={cn(
              "border-t border-border p-2 min-w-0",
              isGroupedRow && "bg-muted/[0.08]",
              rowGroupMeta?.isTop && "border-t-0",
              isGroupedNonTopRow && "border-t-0",
              rowCellIndicatorClass,
            )}
          >
            {isGroupedRow ? null : (
              <RestTimeInput
                value={row.singleSet}
                minimum={1}
                onValueChange={(singleSet) =>
                  onFieldChange("workout", row.rowId, "singleSet", singleSet)
                }
                className="h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={editorMessages.setCountPlaceholder}
              />
            )}
          </td>
          <td
            style={columns.restTime}
            className={cn(
              "border-t border-border p-2 min-w-0",
              isGroupedRow && "bg-muted/[0.08]",
              rowGroupMeta?.isTop && "border-t-0",
              isGroupedNonTopRow && "border-t-0",
              rowCellIndicatorClass,
            )}
          >
            {isGroupedRow ? null : (
              <RestTimeInput
                value={row.restTimeSeconds}
                onValueChange={(restTimeSeconds) =>
                  onFieldChange("workout", row.rowId, "restTimeSeconds", restTimeSeconds)
                }
                className="h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={editorMessages.restTimePlaceholder}
              />
            )}
          </td>
          <td
            style={columns.additionalInfo}
            className={cn(
              "border-t border-border p-2 min-w-0",
              isGroupedRow && "bg-muted/[0.08]",
              rowGroupMeta?.isTop && "border-t-0",
              isGroupedNonTopRow && "border-t-0",
              rowCellIndicatorClass,
            )}
          >
            <input
              value={row.additionalInfo}
              onChange={(event) =>
                onFieldChange("workout", row.rowId, "additionalInfo", event.target.value)
              }
              className="h-11 w-full rounded-md border border-border bg-background px-3 text-base"
              placeholder={editorMessages.additionalInfoPlaceholder}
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
                onFieldChange("workout", row.rowId, "videoUrl", event.target.value)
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
