import {
  createEmptyPlanRow,
  type EditorPlanDocument,
  type PlanRow,
  type PlanSectionKey,
} from "@/lib/editor-model";
import { buildPlanRowBlocks } from "@/lib/plan-row-blocks";
import { collectAdjacentGroupIds, normalizeAdjacentGroupIds } from "@/lib/plan-grouping";
import { parseNonNegativeInteger } from "@/lib/rest-time";
import { normalizePlanGroupMeta } from "@/lib/set-group";

export function isRealRow(row: PlanRow): boolean {
  return Boolean(
    row.name.trim() ||
      row.singleSet > 1 ||
      row.reps.trim() ||
      row.restTimeSeconds > 0 ||
      row.videoUrl.trim() ||
      row.additionalInfo.trim() ||
      row.groupId,
  );
}

export type DropIntentAction = "before" | "after" | "merge";

export type DropIntentDragEntity =
  | {
      kind: "row";
      section: PlanSectionKey;
      rowId: string;
    }
  | {
      kind: "group";
      section: PlanSectionKey;
      groupId: string;
    };

export type DropIntentTarget =
  | {
      kind: "lane";
      section: PlanSectionKey;
      blockIndex: number;
    }
  | {
      kind: "group-header";
      section: PlanSectionKey;
      blockIndex: number;
      groupId: string;
    }
  | {
      kind: "row";
      section: PlanSectionKey;
      rowId: string;
      rowGroupId: string | null;
      rowIndexInGroup: number;
      groupSize: number;
    };

export type DropIntent = {
  dragging: DropIntentDragEntity;
  target: DropIntentTarget;
  action: DropIntentAction;
};

export type DropIntentRowDestination =
  | { kind: "section"; blockIndex: number }
  | { kind: "group"; groupId: string; indexInGroup: number };

export type DropIntentOperation =
  | {
      kind: "move-row-block";
      sourceSection: PlanSectionKey;
      sourceIndex: number;
      destinationSection: PlanSectionKey;
      destinationIndex: number;
    }
  | {
      kind: "move-row-within-group";
      section: PlanSectionKey;
      groupId: string;
      sourceIndexInGroup: number;
      destinationIndexInGroup: number;
    }
  | {
      kind: "move-row-to-destination";
      sourceSection: PlanSectionKey;
      rowId: string;
      destinationSection: PlanSectionKey;
      destination: DropIntentRowDestination;
    }
  | {
      kind: "link-row-with-next";
      section: PlanSectionKey;
      rowId: string;
    };

type SectionDropLookup = {
  rowLocationById: Map<string, { blockIndex: number; rowIndexInBlock: number; groupId: string | null }>;
  groupBlockIndexById: Map<string, { blockIndex: number; groupSize: number }>;
};

function buildSectionDropLookup(rows: PlanRow[]): SectionDropLookup {
  const rowLocationById = new Map<
    string,
    { blockIndex: number; rowIndexInBlock: number; groupId: string | null }
  >();
  const groupBlockIndexById = new Map<string, { blockIndex: number; groupSize: number }>();
  const blocks = buildPlanRowBlocks(rows);

  blocks.forEach((block, blockIndex) => {
    const groupId = block.rows[0]?.groupId ?? null;
    if (groupId && block.isSet) {
      groupBlockIndexById.set(groupId, {
        blockIndex,
        groupSize: block.rows.length,
      });
    }

    block.rows.forEach((row, rowIndexInBlock) => {
      rowLocationById.set(row.rowId, {
        blockIndex,
        rowIndexInBlock,
        groupId: row.groupId,
      });
    });
  });

  return {
    rowLocationById,
    groupBlockIndexById,
  };
}

function adjustDropDestinationBlockIndex(params: {
  sourceSection: PlanSectionKey;
  destinationSection: PlanSectionKey;
  sourceIsStandalone: boolean;
  sourceBlockIndex: number;
  destinationBlockIndex: number;
}): number {
  const {
    sourceSection,
    destinationSection,
    sourceIsStandalone,
    sourceBlockIndex,
    destinationBlockIndex,
  } = params;

  if (!sourceIsStandalone || sourceSection !== destinationSection) {
    return destinationBlockIndex;
  }

  if (sourceBlockIndex < destinationBlockIndex) {
    return Math.max(destinationBlockIndex - 1, 0);
  }

  return destinationBlockIndex;
}

export function resolveDropIntentOperations(
  planData: EditorPlanDocument["planData"],
  intent: DropIntent,
): DropIntentOperation[] {
  const { dragging, target, action } = intent;
  const sourceLookup = buildSectionDropLookup(planData[dragging.section]);
  const destinationLookup =
    dragging.section === target.section
      ? sourceLookup
      : buildSectionDropLookup(planData[target.section]);

  if (dragging.kind === "group") {
    const sourceGroup = sourceLookup.groupBlockIndexById.get(dragging.groupId);
    if (!sourceGroup) {
      return [];
    }

    let destinationBlockIndex = 0;
    if (target.kind === "lane") {
      destinationBlockIndex = target.blockIndex;
    } else if (target.kind === "row") {
      const targetRowLocation = destinationLookup.rowLocationById.get(target.rowId);
      if (!targetRowLocation) {
        return [];
      }
      destinationBlockIndex = targetRowLocation.blockIndex + (action === "after" ? 1 : 0);
    } else {
      destinationBlockIndex = target.blockIndex + (action === "after" ? 1 : 0);
    }

    if (dragging.section === target.section && sourceGroup.blockIndex < destinationBlockIndex) {
      destinationBlockIndex = Math.max(destinationBlockIndex - 1, 0);
    }

    if (dragging.section === target.section && sourceGroup.blockIndex === destinationBlockIndex) {
      return [];
    }

    return [
      {
        kind: "move-row-block",
        sourceSection: dragging.section,
        sourceIndex: sourceGroup.blockIndex,
        destinationSection: target.section,
        destinationIndex: destinationBlockIndex,
      },
    ];
  }

  const sourceRowLocation = sourceLookup.rowLocationById.get(dragging.rowId);
  if (!sourceRowLocation) {
    return [];
  }

  const sourceGroupId = sourceRowLocation.groupId;
  const sourceIsStandalone = !sourceGroupId;

  if (target.kind === "row" && action === "merge") {
    if (!sourceIsStandalone || target.rowGroupId) {
      return [];
    }

    const targetRowLocation = destinationLookup.rowLocationById.get(target.rowId);
    if (!targetRowLocation) {
      return [];
    }

    let insertionBlockIndex = targetRowLocation.blockIndex + 1;
    insertionBlockIndex = adjustDropDestinationBlockIndex({
      sourceSection: dragging.section,
      destinationSection: target.section,
      sourceIsStandalone,
      sourceBlockIndex: sourceRowLocation.blockIndex,
      destinationBlockIndex: insertionBlockIndex,
    });

    return [
      {
        kind: "move-row-to-destination",
        sourceSection: dragging.section,
        rowId: dragging.rowId,
        destinationSection: target.section,
        destination: {
          kind: "section",
          blockIndex: insertionBlockIndex,
        },
      },
      {
        kind: "link-row-with-next",
        section: target.section,
        rowId: target.rowId,
      },
    ];
  }

  if (target.kind === "group-header" && action === "merge") {
    if (!sourceIsStandalone) {
      return [];
    }

    const destinationGroup = destinationLookup.groupBlockIndexById.get(target.groupId);
    if (!destinationGroup) {
      return [];
    }

    return [
      {
        kind: "move-row-to-destination",
        sourceSection: dragging.section,
        rowId: dragging.rowId,
        destinationSection: target.section,
        destination: {
          kind: "group",
          groupId: target.groupId,
          indexInGroup: destinationGroup.groupSize,
        },
      },
    ];
  }

  if (target.kind === "row" && target.rowGroupId) {
    const destinationIndexInGroup = target.rowIndexInGroup + (action === "after" ? 1 : 0);

    if (
      sourceGroupId &&
      sourceGroupId === target.rowGroupId &&
      dragging.section === target.section
    ) {
      let nextIndexInGroup = destinationIndexInGroup;
      if (sourceRowLocation.rowIndexInBlock < nextIndexInGroup) {
        nextIndexInGroup -= 1;
      }
      nextIndexInGroup = Math.max(0, Math.min(nextIndexInGroup, target.groupSize - 1));

      if (nextIndexInGroup === sourceRowLocation.rowIndexInBlock) {
        return [];
      }

      return [
        {
          kind: "move-row-within-group",
          section: dragging.section,
          groupId: target.rowGroupId,
          sourceIndexInGroup: sourceRowLocation.rowIndexInBlock,
          destinationIndexInGroup: nextIndexInGroup,
        },
      ];
    }

    return [
      {
        kind: "move-row-to-destination",
        sourceSection: dragging.section,
        rowId: dragging.rowId,
        destinationSection: target.section,
        destination: {
          kind: "group",
          groupId: target.rowGroupId,
          indexInGroup: destinationIndexInGroup,
        },
      },
    ];
  }

  let destinationBlockIndex = 0;
  if (target.kind === "lane") {
    destinationBlockIndex = target.blockIndex;
  } else if (target.kind === "group-header") {
    destinationBlockIndex = target.blockIndex + (action === "after" ? 1 : 0);
  } else {
    const targetRowLocation = destinationLookup.rowLocationById.get(target.rowId);
    if (!targetRowLocation) {
      return [];
    }
    destinationBlockIndex = targetRowLocation.blockIndex + (action === "after" ? 1 : 0);
  }

  destinationBlockIndex = adjustDropDestinationBlockIndex({
    sourceSection: dragging.section,
    destinationSection: target.section,
    sourceIsStandalone,
    sourceBlockIndex: sourceRowLocation.blockIndex,
    destinationBlockIndex,
  });

  if (
    dragging.section === target.section &&
    sourceIsStandalone &&
    sourceRowLocation.blockIndex === destinationBlockIndex
  ) {
    return [];
  }

  return [
    {
      kind: "move-row-to-destination",
      sourceSection: dragging.section,
      rowId: dragging.rowId,
      destinationSection: target.section,
      destination: {
        kind: "section",
        blockIndex: destinationBlockIndex,
      },
    },
  ];
}

function collectActiveGroupIds(rows: PlanRow[]): Set<string> {
  const groupIds = new Set<string>();
  for (const row of rows) {
    if (row.groupId) {
      groupIds.add(row.groupId);
    }
  }
  return groupIds;
}

function normalizeGroupedSectionRows(
  rows: PlanRow[],
  section: PlanSectionKey,
): PlanRow[] {
  const normalizedRows = normalizeAdjacentGroupIds(rows);
  if (section !== "workout") {
    return normalizedRows;
  }

  const validGroupIds = collectAdjacentGroupIds(normalizedRows);
  return normalizedRows.map((row) => {
    if (!row.groupId || !validGroupIds.has(row.groupId)) {
      return row;
    }

    return {
      ...row,
      restTimeSeconds: 0,
    };
  });
}

export function normalizeSetMetaForDocument(document: EditorPlanDocument): EditorPlanDocument {
  const normalizedWarmupRows = normalizeGroupedSectionRows(document.planData.warmup, "warmup");
  const normalizedWorkoutRows = normalizeGroupedSectionRows(document.planData.workout, "workout");
  const groupIds = new Set<string>([
    ...collectActiveGroupIds(normalizedWarmupRows),
    ...collectActiveGroupIds(normalizedWorkoutRows),
  ]);

  const nextSetMeta: EditorPlanDocument["planData"]["setMeta"] = {};
  for (const groupId of groupIds) {
    const groupRows = [...normalizedWarmupRows, ...normalizedWorkoutRows].filter(
      (row) => row.groupId === groupId,
    );
    const maxRowRestTime = groupRows.reduce(
      (maxValue, row) => Math.max(maxValue, parseNonNegativeInteger(row.restTimeSeconds) ?? 0),
      0,
    );

    nextSetMeta[groupId] = normalizePlanGroupMeta(document.planData.setMeta[groupId], {
      groupSet: 1,
      restTimeSeconds: maxRowRestTime,
    });
  }

  return {
    ...document,
    planData: {
      ...document.planData,
      warmup: normalizedWarmupRows,
      workout: normalizedWorkoutRows,
      setMeta: nextSetMeta,
    },
  };
}

function stripPlaceholderRows(rows: PlanRow[]): PlanRow[] {
  return rows.filter(isRealRow);
}

export function ensureEditableSectionRows(rows: PlanRow[]): PlanRow[] {
  return rows.length > 0 ? rows : [createEmptyPlanRow()];
}

export function normalizeSectionRowsForStore(rows: PlanRow[]): PlanRow[] {
  return ensureEditableSectionRows(normalizeAdjacentGroupIds(rows));
}

export function stripSectionRowsForMove(rows: PlanRow[]): PlanRow[] {
  return stripPlaceholderRows(normalizeAdjacentGroupIds(rows));
}

export function updateGroupedWorkoutRowsToSharedRestTime(
  rows: PlanRow[],
  groupId: string,
): PlanRow[] {
  return rows.map((row) =>
    row.groupId === groupId
      ? {
          ...row,
          restTimeSeconds: 0,
        }
      : row,
  );
}

export function dissolveGroupRows(
  rows: PlanRow[],
  groupId: string,
  section: PlanSectionKey,
  restoredRestTimeSeconds: number,
): PlanRow[] {
  return rows.map((row) =>
    row.groupId === groupId
      ? {
          ...row,
          groupId: null,
          restTimeSeconds: section === "workout" ? restoredRestTimeSeconds : 0,
        }
      : row,
  );
}
