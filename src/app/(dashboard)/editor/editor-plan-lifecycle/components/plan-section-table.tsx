import {
  Fragment,
  type CSSProperties,
  type ComponentPropsWithoutRef,
  type ReactNode,
  useMemo,
} from "react";
import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { PlanRow, PlanSectionKey } from "@/lib/editor-model";
import { type LocaleMessages } from "@/lib/locale";
import { cn } from "@/lib/utils";

import { EDITOR_TABLE_MOBILE_BREAKPOINT_PX } from "../constants";
import {
  getDropCellIndicatorClass,
  getGroupHeaderTargetId,
  getLaneTargetId,
  getRowTargetId,
} from "../dnd-utils";
import {
  buildGroupDisplayIndexById,
  buildRowGroupMeta,
  buildSectionRowBlocks,
  createResolvedTableColumnStyles,
  getSetLetter,
  useMeasuredTableWidth,
} from "../row-block-utils";
import type {
  EditorDragEntity,
  EditorDragState,
  EditorDropTarget,
  RowGroupMeta,
  SectionRowBlock,
} from "../types";
import {
  createPlanDndGroupDraggableId,
  createPlanDndGroupHeaderDropTargetId,
  createPlanDndLaneDropTargetId,
  createPlanDndRowDraggableId,
  createPlanDndRowDropTargetId,
} from "../dnd/dnd-ids";
import { KebabMenu } from "./kebab-menu";

type RowDropTarget = Extract<EditorDropTarget, { kind: "row" }>;
type GroupHeaderDropTarget = Extract<EditorDropTarget, { kind: "group-header" }>;
type LaneDropTarget = Extract<EditorDropTarget, { kind: "lane" }>;

export type PlanSectionRowRenderContext<TColumnKey extends string> = {
  row: PlanRow;
  section: PlanSectionKey;
  block: SectionRowBlock;
  blockIndex: number;
  blockRowIndex: number;
  rowTarget: RowDropTarget;
  rowCellIndicatorClass: string;
  rowGroupMeta: RowGroupMeta | null;
  isGroupedRow: boolean;
  isGroupedNonTopRow: boolean;
  columns: Record<TColumnKey, CSSProperties>;
};

export type PlanSectionGroupHeaderRenderContext<TColumnKey extends string> = {
  section: PlanSectionKey;
  block: SectionRowBlock;
  blockIndex: number;
  groupId: string;
  groupLabel: string;
  groupHeaderTarget: GroupHeaderDropTarget;
  groupHeaderIndicatorClass: string;
  groupHeaderMergeActive: boolean;
  columns: Record<TColumnKey, CSSProperties>;
};

type PlanSectionTableProps<TColumnKey extends string> = {
  section: PlanSectionKey;
  sectionTitle: string;
  rows: PlanRow[];
  tableMinWidthPx: {
    mobile: number;
    desktop: number;
  };
  actionsWidthRem: {
    mobile: number;
    desktop: number;
  };
  columnWeights: Record<TColumnKey, number>;
  columnMinWidthRem: Record<TColumnKey, number>;
  columnCount: number;
  editorMessages: LocaleMessages["editor"];
  dragState: EditorDragState;
  onUnlinkSet: (rowId: string) => void;
  onUngroupSet: (groupId: string) => void;
  onDeleteSet: (groupId: string) => void;
  onInsertBelow: (rowId: string) => void;
  onDeleteRow: (rowId: string) => void;
  renderColumnHeaders: (columns: Record<TColumnKey, CSSProperties>) => ReactNode;
  renderGroupHeaderCells: (
    context: PlanSectionGroupHeaderRenderContext<TColumnKey>,
  ) => ReactNode;
  renderRowCells: (context: PlanSectionRowRenderContext<TColumnKey>) => ReactNode;
};

function getPlanDndDropTargetId(target: EditorDropTarget): string {
  if (target.kind === "lane") {
    return createPlanDndLaneDropTargetId(target.section, target.blockIndex);
  }

  if (target.kind === "group-header") {
    return createPlanDndGroupHeaderDropTargetId(target.section, target.groupId);
  }

  return createPlanDndRowDropTargetId(target.section, target.rowId);
}

function getPlanDndDraggableId(dragEntity: EditorDragEntity): string {
  if (dragEntity.kind === "group") {
    return createPlanDndGroupDraggableId(dragEntity.section, dragEntity.groupId);
  }

  return createPlanDndRowDraggableId(dragEntity.section, dragEntity.rowId);
}

type DroppableTableRowProps = ComponentPropsWithoutRef<"tr"> & {
  dropTarget: EditorDropTarget;
};

function DroppableTableRow({
  dropTarget,
  children,
  ...props
}: DroppableTableRowProps) {
  const { setNodeRef } = useDroppable({
    id: getPlanDndDropTargetId(dropTarget),
    data: {
      dropTarget,
    },
  });

  return (
    <tr ref={setNodeRef} {...props}>
      {children}
    </tr>
  );
}

type LaneDropIndicatorRowProps = {
  dropTarget: LaneDropTarget;
  columnCount: number;
  isDragging: boolean;
  isActive: boolean;
  dropId: string;
  isTerminal?: boolean;
};

function LaneDropIndicatorRow({
  dropTarget,
  columnCount,
  isDragging,
  isActive,
  dropId,
  isTerminal = false,
}: LaneDropIndicatorRowProps) {
  const { setNodeRef } = useDroppable({
    id: getPlanDndDropTargetId(dropTarget),
    data: {
      dropTarget,
    },
  });

  return (
    <tr data-plan-dnd-drop-id={dropId}>
      <td colSpan={columnCount} className="relative h-0 p-0">
        <div
          ref={setNodeRef}
          className={cn(
            "absolute inset-x-0 pointer-events-none",
            isTerminal
              ? isDragging
                ? "top-0 h-16 pointer-events-auto sm:h-12"
                : "top-0 h-3"
              : isDragging
                ? "top-1/2 h-5 -translate-y-1/2 pointer-events-auto sm:h-4"
                : "top-1/2 h-2 -translate-y-1/2",
          )}
        >
          <div
            className={cn(
              "absolute inset-x-0 rounded-full transition-[background-color,height,opacity] duration-150",
              isTerminal ? "top-0" : "top-1/2 -translate-y-1/2",
              isDragging ? "opacity-100" : "opacity-0",
              isActive ? "h-[3px] bg-primary/90" : "h-px bg-primary/25",
            )}
          />
        </div>
      </td>
    </tr>
  );
}

function DraggableHandleButton({
  dragEntity,
  srLabel,
  isDragActive,
}: {
  dragEntity: EditorDragEntity;
  srLabel: string;
  isDragActive: boolean;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: getPlanDndDraggableId(dragEntity),
    data: {
      dragEntity,
    },
  });

  return (
    <Button
      ref={setNodeRef}
      type="button"
      variant="ghost"
      className={cn(
        "h-11 w-11 touch-none select-none p-0",
        isDragActive ? "cursor-grabbing active:cursor-grabbing" : "cursor-grab active:cursor-grabbing",
      )}
      {...listeners}
      {...attributes}
    >
      <span className="sr-only">{srLabel}</span>
      <GripVertical className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}

export function PlanSectionTable<TColumnKey extends string>({
  section,
  sectionTitle,
  rows,
  tableMinWidthPx,
  actionsWidthRem,
  columnWeights,
  columnMinWidthRem,
  columnCount,
  editorMessages,
  dragState,
  onUnlinkSet,
  onUngroupSet,
  onDeleteSet,
  onInsertBelow,
  onDeleteRow,
  renderColumnHeaders,
  renderGroupHeaderCells,
  renderRowCells,
}: PlanSectionTableProps<TColumnKey>) {
  const { active } = useDndContext();
  const rowIndexById = useMemo(() => new Map(rows.map((row, index) => [row.rowId, index])), [rows]);
  const groupMetaByRowId = useMemo(() => buildRowGroupMeta(rows), [rows]);
  const rowBlocks = useMemo(() => buildSectionRowBlocks(rows), [rows]);
  const groupDisplayIndexById = useMemo(() => buildGroupDisplayIndexById(rowBlocks), [rowBlocks]);
  const activeDragId = typeof active?.id === "string" ? active.id : null;
  const hasActiveDrag = Boolean(activeDragId);
  const effectiveOver = hasActiveDrag ? dragState.over : null;
  const { containerRef, tableWidthPx, isMobileViewport } = useMeasuredTableWidth({
    mobileMinWidthPx: tableMinWidthPx.mobile,
    desktopMinWidthPx: tableMinWidthPx.desktop,
    mobileBreakpointPx: EDITOR_TABLE_MOBILE_BREAKPOINT_PX,
  });
  const resolvedActionsWidthRem = isMobileViewport ? actionsWidthRem.mobile : actionsWidthRem.desktop;
  const columnStyles = useMemo(
    () =>
      createResolvedTableColumnStyles(
        resolvedActionsWidthRem,
        columnWeights,
        tableWidthPx,
        columnMinWidthRem,
      ),
    [columnMinWidthRem, columnWeights, resolvedActionsWidthRem, tableWidthPx],
  );

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-3 py-3 sm:px-4">
        <h3 className="text-base font-semibold">{sectionTitle}</h3>
      </header>

      <div ref={containerRef} className="w-full overflow-x-auto">
        <table
          className="table-fixed border-collapse"
          style={{ width: `${columnStyles.tableWidthPx}px` }}
        >
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th
                style={columnStyles.actions}
                className="px-1.5 py-2 text-center font-medium sm:px-2"
              >
                {editorMessages.tableActions}
              </th>
              {renderColumnHeaders(columnStyles.columns)}
            </tr>
          </thead>
          {rowBlocks.map((block, blockIndex) => {
            const blockGroupId = block.isSet ? (block.rows[0]?.groupId ?? null) : null;
            const blockGroupLabel =
              blockGroupId && groupDisplayIndexById.has(blockGroupId)
                ? `${editorMessages.groupTitlePrefix} ${getSetLetter(groupDisplayIndexById.get(blockGroupId) ?? 0)}`
                : null;
            const laneTarget: LaneDropTarget = {
              id: getLaneTargetId(section, blockIndex),
              kind: "lane",
              section,
              blockIndex,
            };
            const laneIsActive =
              effectiveOver?.target.id === laneTarget.id && effectiveOver.action === "before";
            const laneDropId = createPlanDndLaneDropTargetId(section, blockIndex);
            const isGroupDragged =
              blockGroupId !== null &&
              activeDragId === createPlanDndGroupDraggableId(section, blockGroupId);
            const groupHeaderTarget =
              block.isSet && blockGroupId
                ? ({
                    id: getGroupHeaderTargetId(section, blockGroupId),
                    kind: "group-header",
                    section,
                    blockIndex,
                    groupId: blockGroupId,
                  } satisfies EditorDropTarget)
                : null;
            const groupHeaderIndicatorClass = groupHeaderTarget
              ? getDropCellIndicatorClass(effectiveOver, groupHeaderTarget.id)
              : "";
            const groupHeaderMergeActive =
              effectiveOver?.target.id === groupHeaderTarget?.id &&
              effectiveOver?.action === "merge";

            return (
              <Fragment key={`${section}:block:${block.blockId}`}>
                <tbody>
                  <LaneDropIndicatorRow
                    dropTarget={laneTarget}
                    columnCount={columnCount}
                    isDragging={hasActiveDrag}
                    isActive={laneIsActive}
                    dropId={laneDropId}
                  />
                </tbody>
                <tbody
                  className={cn(block.isSet && "bg-muted/[0.12]", isGroupDragged && "opacity-40")}
                >
                  {groupHeaderTarget && blockGroupLabel ? (
                    <DroppableTableRow
                      dropTarget={groupHeaderTarget}
                      data-plan-dnd-drop-id={createPlanDndGroupHeaderDropTargetId(
                        section,
                        groupHeaderTarget.groupId,
                      )}
                    >
                      <td
                        style={columnStyles.actions}
                        className={cn(
                          "border-t border-border bg-muted/25 px-1 py-2 align-middle sm:px-1.5",
                          groupHeaderIndicatorClass,
                          groupHeaderMergeActive && "bg-primary/15",
                        )}
                      >
                        <div className="flex items-center justify-center gap-0.5">
                          <DraggableHandleButton
                            dragEntity={{
                              kind: "group",
                              section,
                              groupId: groupHeaderTarget.groupId,
                              sourceBlockIndex: blockIndex,
                            }}
                            srLabel={editorMessages.srDragGroup}
                            isDragActive={hasActiveDrag}
                          />
                          <KebabMenu
                            srLabel={blockGroupLabel}
                            actions={[
                              {
                                label: editorMessages.groupMenuUngroupSet,
                                onSelect: () => onUngroupSet(groupHeaderTarget.groupId),
                              },
                              {
                                label: editorMessages.groupMenuDeleteSet,
                                onSelect: () => onDeleteSet(groupHeaderTarget.groupId),
                              },
                            ]}
                          />
                        </div>
                      </td>
                      {renderGroupHeaderCells({
                        section,
                        block,
                        blockIndex,
                        groupId: groupHeaderTarget.groupId,
                        groupLabel: blockGroupLabel,
                        groupHeaderTarget,
                        groupHeaderIndicatorClass,
                        groupHeaderMergeActive,
                        columns: columnStyles.columns,
                      })}
                    </DroppableTableRow>
                  ) : null}
                  {block.rows.map((row, blockRowIndex) => {
                    const rowIndex = rowIndexById.get(row.rowId) ?? -1;
                    if (rowIndex === -1) {
                      return null;
                    }

                    const rowTarget: RowDropTarget = {
                      id: getRowTargetId(section, row.rowId),
                      kind: "row",
                      section,
                      blockIndex,
                      rowId: row.rowId,
                      rowGroupId: row.groupId ?? null,
                      rowIndexInGroup: blockRowIndex,
                      groupSize: block.rows.length,
                    };
                    const rowCellIndicatorClass = getDropCellIndicatorClass(
                      effectiveOver,
                      rowTarget.id,
                    );
                    const rowGroupMeta = groupMetaByRowId.get(row.rowId) ?? null;
                    const isGroupedRow = Boolean(rowGroupMeta);
                    const isGroupedNonTopRow = Boolean(rowGroupMeta && !rowGroupMeta.isTop);
                    const isRowDragged =
                      activeDragId === createPlanDndRowDraggableId(section, row.rowId);

                    return (
                      <DroppableTableRow
                        dropTarget={rowTarget}
                        key={row.rowId}
                        data-editor-row-id={`${section}:${row.rowId}`}
                        data-plan-dnd-drop-id={createPlanDndRowDropTargetId(section, row.rowId)}
                        className={cn(
                          "align-top scroll-mb-40 scroll-mt-20",
                          isRowDragged && "opacity-40",
                        )}
                      >
                        <td
                          style={columnStyles.actions}
                          className={cn(
                            "border-t border-border px-1 py-2 sm:px-1.5",
                            isGroupedRow && "bg-muted/[0.08]",
                            rowGroupMeta?.isTop && "border-t-0",
                            isGroupedNonTopRow && "border-t-0",
                            rowCellIndicatorClass,
                          )}
                        >
                          <div
                            className={cn(
                              "flex items-center justify-center gap-0.5",
                              isGroupedRow && "ml-1 sm:ml-1.5",
                            )}
                          >
                            <DraggableHandleButton
                              dragEntity={{
                                kind: "row",
                              section,
                              rowId: row.rowId,
                              sourceGroupId: row.groupId ?? null,
                              sourceBlockIndex: blockIndex,
                              sourceIndexInGroup: blockRowIndex,
                            }}
                              srLabel={editorMessages.srDragRow}
                              isDragActive={hasActiveDrag}
                            />
                            <KebabMenu
                              srLabel={editorMessages.tableActions}
                              actions={[
                                ...(isGroupedRow
                                  ? [
                                      {
                                        label: editorMessages.rowMenuRemoveFromGroup,
                                        onSelect: () => onUnlinkSet(row.rowId),
                                      },
                                    ]
                                  : []),
                                {
                                  label: editorMessages.addExerciseBelow,
                                  onSelect: () => onInsertBelow(row.rowId),
                                },
                                {
                                  label: editorMessages.rowMenuDeleteExercise,
                                  onSelect: () => onDeleteRow(row.rowId),
                                },
                              ]}
                            />
                          </div>
                        </td>
                        {renderRowCells({
                          row,
                          section,
                          block,
                          blockIndex,
                          blockRowIndex,
                          rowTarget,
                          rowCellIndicatorClass,
                          rowGroupMeta,
                          isGroupedRow,
                          isGroupedNonTopRow,
                          columns: columnStyles.columns,
                        })}
                      </DroppableTableRow>
                    );
                  })}
                </tbody>
              </Fragment>
            );
          })}
          <tbody>
            <LaneDropIndicatorRow
              dropTarget={{
                id: getLaneTargetId(section, rowBlocks.length),
                kind: "lane",
                section,
                blockIndex: rowBlocks.length,
              }}
              columnCount={columnCount}
              isDragging={hasActiveDrag}
              isActive={
                effectiveOver?.target.id === getLaneTargetId(section, rowBlocks.length) &&
                effectiveOver.action === "before"
              }
              dropId={createPlanDndLaneDropTargetId(section, rowBlocks.length)}
              isTerminal
            />
          </tbody>
        </table>
      </div>
    </section>
  );
}
