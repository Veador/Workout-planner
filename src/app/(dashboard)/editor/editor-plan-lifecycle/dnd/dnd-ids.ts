import type { PlanSectionKey } from "@/lib/editor-model";

const DRAG_ID_PREFIX = "plan-dnd-drag";
const DROP_ID_PREFIX = "plan-dnd-drop";

export function createPlanDndRowDraggableId(section: PlanSectionKey, rowId: string): string {
  return `${DRAG_ID_PREFIX}:row:${section}:${rowId}`;
}

export function createPlanDndGroupDraggableId(section: PlanSectionKey, groupId: string): string {
  return `${DRAG_ID_PREFIX}:group:${section}:${groupId}`;
}

export function createPlanDndLaneDropTargetId(
  section: PlanSectionKey,
  blockIndex: number,
): string {
  return `${DROP_ID_PREFIX}:lane:${section}:${blockIndex}`;
}

export function createPlanDndGroupHeaderDropTargetId(
  section: PlanSectionKey,
  groupId: string,
): string {
  return `${DROP_ID_PREFIX}:group-header:${section}:${groupId}`;
}

export function createPlanDndRowDropTargetId(section: PlanSectionKey, rowId: string): string {
  return `${DROP_ID_PREFIX}:row:${section}:${rowId}`;
}
