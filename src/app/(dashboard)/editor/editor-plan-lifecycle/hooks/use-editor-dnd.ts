import {
  type DndContextProps,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { EditorPlanDocument } from "@/lib/editor-model";
import type { DropIntent } from "@/lib/editor-plan-domain";

import { planEditorCollisionDetection } from "../dnd/dnd-collision";
import {
  isSameDragEntity,
  resolveDragEntityFromUnknown,
  resolveHoverFromEvent,
} from "../dnd/dnd-event-resolvers";
import { usePlanDndSensors } from "../dnd/dnd-sensors";
import type { PlanDndOverlayPreview } from "../dnd/dnd-types";
import {
  buildGroupDisplayIndexById,
  buildSectionRowBlocks,
  getSetLetter,
} from "../row-block-utils";
import type {
  EditorDragEntity,
  EditorDragHoverState,
  EditorDragState,
} from "../types";

type UseEditorDnDParams = {
  loadedPlan: EditorPlanDocument | null;
  groupTitlePrefix: string;
  applyDropIntent: (intent: DropIntent) => void;
};

type EditorDnDContextBindings = Pick<
  DndContextProps,
  | "sensors"
  | "collisionDetection"
  | "autoScroll"
  | "onDragAbort"
  | "onDragStart"
  | "onDragMove"
  | "onDragOver"
  | "onDragEnd"
  | "onDragCancel"
>;

type UseEditorDnDResult = {
  editorDragState: EditorDragState;
  overlayPreview: PlanDndOverlayPreview | null;
  dndContext: EditorDnDContextBindings;
};

const PLAN_EDITOR_AUTO_SCROLL: NonNullable<DndContextProps["autoScroll"]> = {
  enabled: true,
  acceleration: 8,
  interval: 8,
  threshold: {
    x: 0.04,
    y: 0.12,
  },
};
const PLAN_EDITOR_ACTIVE_DRAG_CURSOR_CLASS = "editor-dnd-drag-active-cursor";

function buildOverlayPreview(
  loadedPlan: EditorPlanDocument | null,
  groupTitlePrefix: string,
  dragging: EditorDragEntity | null,
): PlanDndOverlayPreview | null {
  if (!loadedPlan || !dragging) {
    return null;
  }

  if (dragging.kind === "row") {
    const row = loadedPlan.planData[dragging.section].find((candidate) => candidate.rowId === dragging.rowId);
    if (!row) {
      return null;
    }

    return {
      kind: "row",
      section: dragging.section,
      row,
    };
  }

  const sectionRows = loadedPlan.planData[dragging.section];
  const sectionBlocks = buildSectionRowBlocks(sectionRows);
  const groupBlock = sectionBlocks.find(
    (block) => block.isSet && block.rows[0]?.groupId === dragging.groupId,
  );
  if (!groupBlock) {
    return null;
  }

  const groupDisplayIndexById = buildGroupDisplayIndexById(sectionBlocks);
  const groupDisplayIndex = groupDisplayIndexById.get(dragging.groupId) ?? 0;

  return {
    kind: "group",
    section: dragging.section,
    groupId: dragging.groupId,
    groupLabel: `${groupTitlePrefix} ${getSetLetter(groupDisplayIndex)}`,
    rows: groupBlock.rows,
    groupSet: loadedPlan.planData.setMeta[dragging.groupId]?.groupSet ?? 1,
    restTimeSeconds: loadedPlan.planData.setMeta[dragging.groupId]?.restTimeSeconds ?? 0,
  };
}

function resolveDraggingFromEvent(
  event: Pick<DragMoveEvent, "active">,
  currentDragging: EditorDragEntity | null,
): EditorDragEntity | null {
  return currentDragging ?? resolveDragEntityFromUnknown(event.active.data.current?.dragEntity);
}

function reduceDragState(params: {
  previousState: EditorDragState;
  dragging: EditorDragEntity;
  nextOver: EditorDragHoverState | null;
}): EditorDragState {
  const { previousState, dragging, nextOver } = params;

  if (!nextOver) {
    if (previousState.over) {
      return {
        dragging,
        over: null,
      };
    }

    return previousState.dragging
      ? previousState
      : {
          dragging,
          over: null,
        };
  }

  if (
    isSameDragEntity(previousState.dragging, dragging) &&
    previousState.over?.target.id === nextOver.target.id &&
    previousState.over?.action === nextOver.action
  ) {
    return previousState;
  }

  return {
    dragging,
    over: nextOver,
  };
}

export function useEditorDnD({
  loadedPlan,
  groupTitlePrefix,
  applyDropIntent,
}: UseEditorDnDParams): UseEditorDnDResult {
  const sensors = usePlanDndSensors();
  const [editorDragState, setEditorDragState] = useState<EditorDragState>({
    dragging: null,
    over: null,
  });
  const editorDragStateRef = useRef(editorDragState);

  useEffect(() => {
    editorDragStateRef.current = editorDragState;
  }, [editorDragState]);

  useEffect(() => {
    setEditorDragState({
      dragging: null,
      over: null,
    });
  }, [loadedPlan?.id]);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const root = document.documentElement;
    if (editorDragState.dragging) {
      root.classList.add(PLAN_EDITOR_ACTIVE_DRAG_CURSOR_CLASS);
    } else {
      root.classList.remove(PLAN_EDITOR_ACTIVE_DRAG_CURSOR_CLASS);
    }

    return () => {
      root.classList.remove(PLAN_EDITOR_ACTIVE_DRAG_CURSOR_CLASS);
    };
  }, [editorDragState.dragging]);

  const updateOverStateFromEvent = useCallback(
    (event: DragMoveEvent | DragOverEvent) => {
      const dragging = resolveDraggingFromEvent(event, editorDragStateRef.current.dragging);
      if (!dragging) {
        return;
      }

      const nextOver = resolveHoverFromEvent({
        event,
        dragging,
        previousHover: editorDragStateRef.current.over,
      });

      setEditorDragState((previousState) => {
        return reduceDragState({
          previousState,
          dragging,
          nextOver,
        });
      });
    },
    [],
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const dragging = resolveDragEntityFromUnknown(event.active.data.current?.dragEntity);
    if (!dragging) {
      setEditorDragState({
        dragging: null,
        over: null,
      });
      return;
    }

    setEditorDragState({
      dragging,
      over: null,
    });
  }, []);

  const handleDragMove = useCallback(
    (event: DragMoveEvent) => {
      updateOverStateFromEvent(event);
    },
    [updateOverStateFromEvent],
  );

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      updateOverStateFromEvent(event);
    },
    [updateOverStateFromEvent],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const dragging = resolveDraggingFromEvent(event, editorDragStateRef.current.dragging);
      let over = editorDragStateRef.current.over;

      if (!over && dragging) {
        over = resolveHoverFromEvent({
          event,
          dragging,
          previousHover: over,
        });
      }

      try {
        if (dragging && over) {
          applyDropIntent({
            dragging,
            target: over.target,
            action: over.action,
          });
        }
      } finally {
        setEditorDragState({
          dragging: null,
          over: null,
        });
      }
    },
    [applyDropIntent],
  );

  const handleDragAbort = useCallback(() => {
    setEditorDragState({
      dragging: null,
      over: null,
    });
  }, []);

  const handleDragCancel = useCallback(() => {
    setEditorDragState({
      dragging: null,
      over: null,
    });
  }, []);

  const overlayPreview = useMemo(
    () => buildOverlayPreview(loadedPlan, groupTitlePrefix, editorDragState.dragging),
    [editorDragState.dragging, groupTitlePrefix, loadedPlan],
  );

  return {
    editorDragState,
    overlayPreview,
    dndContext: {
      sensors,
      collisionDetection: planEditorCollisionDetection,
      autoScroll: PLAN_EDITOR_AUTO_SCROLL,
      onDragAbort: handleDragAbort,
      onDragStart: handleDragStart,
      onDragMove: handleDragMove,
      onDragOver: handleDragOver,
      onDragEnd: handleDragEnd,
      onDragCancel: handleDragCancel,
    },
  };
}
