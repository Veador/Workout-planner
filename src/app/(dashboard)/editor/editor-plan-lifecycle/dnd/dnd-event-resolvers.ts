import {
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
} from "@dnd-kit/core";

import { classifyDropActionFromClientY } from "./dnd-action-classifier";
import {
  getGroupHeaderTargetId,
  getLaneTargetId,
  getRowTargetId,
} from "../dnd-utils";
import type {
  EditorDragEntity,
  EditorDragHoverState,
  EditorDropTarget,
} from "../types";

export function isSameDragEntity(left: EditorDragEntity | null, right: EditorDragEntity): boolean {
  if (!left || left.kind !== right.kind || left.section !== right.section) {
    return false;
  }

  if (left.kind === "row" && right.kind === "row") {
    return left.rowId === right.rowId;
  }

  if (left.kind === "group" && right.kind === "group") {
    return left.groupId === right.groupId;
  }

  return false;
}

export function resolveDragEntityFromUnknown(value: unknown): EditorDragEntity | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const rawKind = Reflect.get(value, "kind");
  const rawSection = Reflect.get(value, "section");
  if ((rawKind !== "row" && rawKind !== "group") || (rawSection !== "warmup" && rawSection !== "workout")) {
    return null;
  }

  if (rawKind === "group") {
    const rawGroupId = Reflect.get(value, "groupId");
    const rawSourceBlockIndex = Reflect.get(value, "sourceBlockIndex");
    if (
      typeof rawGroupId !== "string" ||
      !rawGroupId.trim() ||
      typeof rawSourceBlockIndex !== "number" ||
      !Number.isInteger(rawSourceBlockIndex) ||
      rawSourceBlockIndex < 0
    ) {
      return null;
    }

    return {
      kind: "group",
      section: rawSection,
      groupId: rawGroupId,
      sourceBlockIndex: rawSourceBlockIndex,
    };
  }

  const rawRowId = Reflect.get(value, "rowId");
  const rawSourceGroupId = Reflect.get(value, "sourceGroupId");
  const rawSourceBlockIndex = Reflect.get(value, "sourceBlockIndex");
  const rawSourceIndexInGroup = Reflect.get(value, "sourceIndexInGroup");
  if (
    typeof rawRowId !== "string" ||
    !rawRowId.trim() ||
    (rawSourceGroupId !== null &&
      rawSourceGroupId !== undefined &&
      typeof rawSourceGroupId !== "string") ||
    typeof rawSourceBlockIndex !== "number" ||
    !Number.isInteger(rawSourceBlockIndex) ||
    rawSourceBlockIndex < 0 ||
    typeof rawSourceIndexInGroup !== "number" ||
    !Number.isInteger(rawSourceIndexInGroup) ||
    rawSourceIndexInGroup < 0
  ) {
    return null;
  }

  return {
    kind: "row",
    section: rawSection,
    rowId: rawRowId,
    sourceGroupId: typeof rawSourceGroupId === "string" ? rawSourceGroupId : null,
    sourceBlockIndex: rawSourceBlockIndex,
    sourceIndexInGroup: rawSourceIndexInGroup,
  };
}

export function resolveDropTargetFromUnknown(value: unknown): EditorDropTarget | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const rawKind = Reflect.get(value, "kind");
  const rawSection = Reflect.get(value, "section");
  const rawBlockIndex = Reflect.get(value, "blockIndex");
  if (
    (rawKind !== "lane" && rawKind !== "group-header" && rawKind !== "row") ||
    (rawSection !== "warmup" && rawSection !== "workout") ||
    typeof rawBlockIndex !== "number" ||
    !Number.isInteger(rawBlockIndex) ||
    rawBlockIndex < 0
  ) {
    return null;
  }

  if (rawKind === "lane") {
    return {
      id: getLaneTargetId(rawSection, rawBlockIndex),
      kind: "lane",
      section: rawSection,
      blockIndex: rawBlockIndex,
    };
  }

  if (rawKind === "group-header") {
    const rawGroupId = Reflect.get(value, "groupId");
    if (
      typeof rawGroupId !== "string" ||
      !rawGroupId.trim()
    ) {
      return null;
    }

    return {
      id: getGroupHeaderTargetId(rawSection, rawGroupId),
      kind: "group-header",
      section: rawSection,
      blockIndex: rawBlockIndex,
      groupId: rawGroupId,
    };
  }

  const rawRowId = Reflect.get(value, "rowId");
  const rawRowGroupId = Reflect.get(value, "rowGroupId");
  const rawRowIndexInGroup = Reflect.get(value, "rowIndexInGroup");
  const rawGroupSize = Reflect.get(value, "groupSize");
  if (
    typeof rawRowId !== "string" ||
    !rawRowId.trim() ||
    (rawRowGroupId !== null &&
      rawRowGroupId !== undefined &&
      typeof rawRowGroupId !== "string") ||
    typeof rawRowIndexInGroup !== "number" ||
    !Number.isInteger(rawRowIndexInGroup) ||
    rawRowIndexInGroup < 0 ||
    typeof rawGroupSize !== "number" ||
    !Number.isInteger(rawGroupSize) ||
    rawGroupSize < 1
  ) {
    return null;
  }

  return {
    id: getRowTargetId(rawSection, rawRowId),
    kind: "row",
    section: rawSection,
    blockIndex: rawBlockIndex,
    rowId: rawRowId,
    rowGroupId: typeof rawRowGroupId === "string" ? rawRowGroupId : null,
    rowIndexInGroup: rawRowIndexInGroup,
    groupSize: rawGroupSize,
  };
}

function resolveClientYFromDragEvent(
  event: Pick<DragMoveEvent, "activatorEvent" | "delta" | "active">,
): number | null {
  const activatorEvent = event.activatorEvent;

  if (activatorEvent instanceof MouseEvent || activatorEvent instanceof PointerEvent) {
    return activatorEvent.clientY + event.delta.y;
  }

  if (typeof TouchEvent !== "undefined" && activatorEvent instanceof TouchEvent) {
    const touch = activatorEvent.touches[0] ?? activatorEvent.changedTouches[0];
    return touch ? touch.clientY + event.delta.y : null;
  }

  const translatedRect = event.active.rect.current.translated;
  if (translatedRect) {
    return translatedRect.top + translatedRect.height / 2;
  }

  const initialRect = event.active.rect.current.initial;
  if (initialRect) {
    return initialRect.top + initialRect.height / 2 + event.delta.y;
  }

  return null;
}

type ResolveHoverFromEventParams = {
  event: DragMoveEvent | DragOverEvent | DragEndEvent;
  dragging: EditorDragEntity;
  previousHover: EditorDragHoverState | null;
};

export function resolveHoverFromEvent({
  event,
  dragging,
  previousHover,
}: ResolveHoverFromEventParams): EditorDragHoverState | null {
  if (!event.over) {
    return null;
  }

  const target = resolveDropTargetFromUnknown(event.over.data.current?.dropTarget);
  const clientY = resolveClientYFromDragEvent(event);
  if (!target || clientY === null) {
    return null;
  }

  const action = classifyDropActionFromClientY({
    dragging,
    target,
    targetRect: event.over.rect,
    clientY,
    previousHover,
  });
  if (!action) {
    return null;
  }

  return {
    target,
    action,
  };
}
