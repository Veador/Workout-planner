import type { PlanRow, PlanSectionKey, PersistedPlanData } from "@/lib/editor-model";

export type PlanSummary = {
  id: string;
  title: string;
  createdAt: string;
};

export type PlanRecord = {
  id: string;
  clientId: string;
  title: string;
  createdAt: string;
  planData: unknown;
};

export type SavedPlanSnapshot = {
  planId: string;
  serializedPlanData: string;
  payload: {
    id: string;
    clientId: string;
    title: string;
    createdAt: string;
    planData: PersistedPlanData;
  };
};

export type PendingLeaveAction = {
  run: () => Promise<void> | void;
};

export type EditablePlanField =
  | "name"
  | "singleSet"
  | "reps"
  | "restTimeSeconds"
  | "videoUrl"
  | "additionalInfo";

export type OnRowFieldChange = (
  section: PlanSectionKey,
  rowId: string,
  field: EditablePlanField,
  value: string | number,
) => void;

export type GroupBlockMeta = {
  groupId: string;
  startIndex: number;
  endIndex: number;
  size: number;
};

export type RowGroupMeta = GroupBlockMeta & {
  indexInGroup: number;
  isTop: boolean;
  isBottom: boolean;
};

export type SectionRowBlock = {
  blockId: string;
  rows: PlanRow[];
  isSet: boolean;
};

export type EditorDragAction = "before" | "after" | "merge";

export type EditorDragEntity =
  | {
      kind: "row";
      section: PlanSectionKey;
      rowId: string;
      sourceGroupId: string | null;
      sourceBlockIndex: number;
      sourceIndexInGroup: number;
    }
  | {
      kind: "group";
      section: PlanSectionKey;
      groupId: string;
      sourceBlockIndex: number;
    };

export type EditorDropTarget =
  | {
      id: string;
      kind: "lane";
      section: PlanSectionKey;
      blockIndex: number;
    }
  | {
      id: string;
      kind: "group-header";
      section: PlanSectionKey;
      blockIndex: number;
      groupId: string;
    }
  | {
      id: string;
      kind: "row";
      section: PlanSectionKey;
      blockIndex: number;
      rowId: string;
      rowGroupId: string | null;
      rowIndexInGroup: number;
      groupSize: number;
    };

export type EditorDragHoverState = {
  target: EditorDropTarget;
  action: EditorDragAction;
};

export type EditorDragState = {
  dragging: EditorDragEntity | null;
  over: EditorDragHoverState | null;
};
