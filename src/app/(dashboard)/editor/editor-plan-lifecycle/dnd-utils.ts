import type { PlanSectionKey } from "@/lib/editor-model";

import type { EditorDragHoverState } from "./types";

export function getLaneTargetId(section: PlanSectionKey, blockIndex: number): string {
  return `lane:${section}:${blockIndex}`;
}

export function getGroupHeaderTargetId(section: PlanSectionKey, groupId: string): string {
  return `group-header:${section}:${groupId}`;
}

export function getRowTargetId(section: PlanSectionKey, rowId: string): string {
  return `row:${section}:${rowId}`;
}

export function getDropCellIndicatorClass(
  hoverState: EditorDragHoverState | null,
  targetId: string,
): string {
  if (!hoverState || hoverState.target.id !== targetId) {
    return "";
  }

  if (hoverState.action === "merge") {
    return "bg-primary/[0.08]";
  }

  if (hoverState.action === "before") {
    return "bg-primary/[0.04] shadow-[inset_0_3px_0_0_hsl(var(--primary))]";
  }

  return "bg-primary/[0.04] shadow-[inset_0_-3px_0_0_hsl(var(--primary))]";
}
