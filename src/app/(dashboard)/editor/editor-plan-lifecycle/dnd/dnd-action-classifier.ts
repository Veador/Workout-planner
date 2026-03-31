import type {
  EditorDragAction,
  EditorDragEntity,
  EditorDragHoverState,
  EditorDropTarget,
} from "../types";

type DropRect = Pick<DOMRectReadOnly, "top" | "height">;

type MergeZoneThresholds = {
  edgeRatio: number;
  minEdgePx: number;
  hysteresisPx: number;
};

type SplitZoneThresholds = {
  splitRatio: number;
  hysteresisPx: number;
};

export const PLAN_DND_ACTION_THRESHOLDS = {
  standaloneRow: {
    edgeRatio: 0.25,
    minEdgePx: 10,
    hysteresisPx: 4,
  },
  groupedRow: {
    splitRatio: 0.5,
    hysteresisPx: 4,
  },
  groupHeader: {
    edgeRatio: 0.25,
    minEdgePx: 10,
    hysteresisPx: 4,
  },
} as const satisfies {
  standaloneRow: MergeZoneThresholds;
  groupedRow: SplitZoneThresholds;
  groupHeader: MergeZoneThresholds;
};

type ClassifyDropActionParams = {
  dragging: EditorDragEntity;
  target: EditorDropTarget;
  targetRect: DropRect;
  clientY: number;
  previousHover: EditorDragHoverState | null;
};

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function getPointerOffsetYWithinTarget(
  targetRect: DropRect,
  clientY: number,
): { offsetY: number; height: number } {
  const height = Math.max(1, targetRect.height);
  const offsetY = clamp(clientY - targetRect.top, 0, height);
  return { offsetY, height };
}

function getPreviousActionForTarget(
  previousHover: EditorDragHoverState | null,
  targetId: string,
): EditorDragAction | null {
  if (!previousHover || previousHover.target.id !== targetId) {
    return null;
  }

  return previousHover.action;
}

function classifySplitZoneAction(params: {
  offsetY: number;
  height: number;
  previousAction: EditorDragAction | null;
  thresholds: SplitZoneThresholds;
}): EditorDragAction {
  const { offsetY, height, previousAction, thresholds } = params;
  const splitY = height * thresholds.splitRatio;

  if (previousAction === "before" && offsetY <= splitY + thresholds.hysteresisPx) {
    return "before";
  }

  if (previousAction === "after" && offsetY >= splitY - thresholds.hysteresisPx) {
    return "after";
  }

  return offsetY < splitY ? "before" : "after";
}

function resolveMergeZoneEdgePx(height: number, thresholds: MergeZoneThresholds): number {
  const ratioEdgePx = height * thresholds.edgeRatio;
  const boundedEdgePx = Math.max(ratioEdgePx, thresholds.minEdgePx);

  // Keep a non-negative center zone even for compact targets.
  return Math.min(boundedEdgePx, Math.max(0, height / 2 - 1));
}

function classifyMergeZoneAction(params: {
  offsetY: number;
  height: number;
  previousAction: EditorDragAction | null;
  thresholds: MergeZoneThresholds;
}): EditorDragAction {
  const { offsetY, height, previousAction, thresholds } = params;
  const edgePx = resolveMergeZoneEdgePx(height, thresholds);
  const topBoundary = edgePx;
  const bottomBoundary = height - edgePx;

  if (previousAction === "before" && offsetY <= topBoundary + thresholds.hysteresisPx) {
    return "before";
  }

  if (previousAction === "after" && offsetY >= bottomBoundary - thresholds.hysteresisPx) {
    return "after";
  }

  if (
    previousAction === "merge" &&
    offsetY >= topBoundary - thresholds.hysteresisPx &&
    offsetY <= bottomBoundary + thresholds.hysteresisPx
  ) {
    return "merge";
  }

  if (offsetY < topBoundary) {
    return "before";
  }

  if (offsetY > bottomBoundary) {
    return "after";
  }

  return "merge";
}

export function classifyDropActionFromClientY({
  dragging,
  target,
  targetRect,
  clientY,
  previousHover,
}: ClassifyDropActionParams): EditorDragAction | null {
  if (target.kind === "lane") {
    return "before";
  }

  const { offsetY, height } = getPointerOffsetYWithinTarget(targetRect, clientY);
  const previousAction = getPreviousActionForTarget(previousHover, target.id);

  if (target.kind === "row") {
    if (dragging.kind === "row" && dragging.rowId === target.rowId) {
      return null;
    }

    if (target.rowGroupId) {
      return classifySplitZoneAction({
        offsetY,
        height,
        previousAction,
        thresholds: PLAN_DND_ACTION_THRESHOLDS.groupedRow,
      });
    }

    const canMergeStandaloneRows =
      dragging.kind === "row" && !dragging.sourceGroupId && !target.rowGroupId;
    if (canMergeStandaloneRows) {
      return classifyMergeZoneAction({
        offsetY,
        height,
        previousAction,
        thresholds: PLAN_DND_ACTION_THRESHOLDS.standaloneRow,
      });
    }

    return classifySplitZoneAction({
      offsetY,
      height,
      previousAction,
      thresholds: PLAN_DND_ACTION_THRESHOLDS.groupedRow,
    });
  }

  const canMergeIntoGroupHeader = dragging.kind === "row" && !dragging.sourceGroupId;
  if (canMergeIntoGroupHeader) {
    return classifyMergeZoneAction({
      offsetY,
      height,
      previousAction,
      thresholds: PLAN_DND_ACTION_THRESHOLDS.groupHeader,
    });
  }

  return classifySplitZoneAction({
    offsetY,
    height,
    previousAction,
    thresholds: PLAN_DND_ACTION_THRESHOLDS.groupedRow,
  });
}
