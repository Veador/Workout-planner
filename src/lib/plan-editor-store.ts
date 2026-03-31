import { create } from "zustand";

import {
  createEmptyPlanRow,
  type EditorPlanDocument,
  type PlanRow,
  type PlanSectionKey,
  parseApiPlanRecord,
  toPersistedPlanData,
  toEditorPlanDocument,
} from "@/lib/editor-model";
import {
  dissolveGroupRows,
  type DropIntent,
  isRealRow,
  normalizeSectionRowsForStore,
  normalizeSetMetaForDocument,
  resolveDropIntentOperations,
  stripSectionRowsForMove,
  updateGroupedWorkoutRowsToSharedRestTime,
} from "@/lib/editor-plan-domain";
import {
  findGroupIndicesByGroupId,
  hasContiguousGroupWithAtLeastTwoRows,
  isContiguousIndices,
  normalizeAdjacentGroupIds,
} from "@/lib/plan-grouping";
import { parseIntegerAtLeast, parseNonNegativeInteger } from "@/lib/rest-time";
import { createSetGroupId, normalizePlanGroupMeta } from "@/lib/set-group";
import { buildPlanRowBlocks } from "@/lib/plan-row-blocks";
import type { ExerciseCatalogItem } from "@/lib/catalog-store";

type ApiError = {
  error?: string;
};

type EditablePlanField =
  | "name"
  | "singleSet"
  | "reps"
  | "restTimeSeconds"
  | "videoUrl"
  | "additionalInfo";

type LoadPlanOptions = {
  expectedClientId?: string;
};

type ExerciseSnapshotSource = Pick<
  ExerciseCatalogItem,
  "name" | "defaultSingleSet" | "defaultReps" | "restTimeSeconds" | "videoUrl" | "additionalInfo"
>;

type PlanEditorStoreState = {
  document: EditorPlanDocument | null;
  isLoading: boolean;
  loadError: string | null;
  isSaving: boolean;
  saveError: string | null;
  setLoadError: (error: string | null) => void;
  setSaveError: (error: string | null) => void;
  clearDocument: () => void;
  hydrateDocument: (payload: unknown, options?: LoadPlanOptions) => EditorPlanDocument | null;
  loadPlan: (planId: string, options?: LoadPlanOptions) => Promise<EditorPlanDocument | null>;
  savePlan: () => Promise<EditorPlanDocument | null>;
  updateRowField: (
    section: PlanSectionKey,
    rowId: string,
    field: EditablePlanField,
    value: string | number,
  ) => void;
  updateGroupSet: (groupId: string, groupSet: number) => void;
  applyExerciseSnapshotToRow: (
    section: PlanSectionKey,
    rowId: string,
    exercise: ExerciseSnapshotSource,
  ) => void;
  linkRowWithNext: (section: PlanSectionKey, rowId: string) => void;
  unlinkSetByRow: (section: PlanSectionKey, rowId: string) => void;
  ungroupSetByGroupId: (section: PlanSectionKey, groupId: string) => void;
  deleteSetByGroupId: (section: PlanSectionKey, groupId: string) => void;
  moveRowWithinGroup: (
    section: PlanSectionKey,
    groupId: string,
    sourceIndexInGroup: number,
    destinationIndexInGroup: number,
  ) => void;
  moveRowToDestination: (
    sourceSection: PlanSectionKey,
    rowId: string,
    destinationSection: PlanSectionKey,
    destination:
      | { kind: "section"; blockIndex: number }
      | { kind: "group"; groupId: string; indexInGroup: number },
  ) => void;
  insertRowBelow: (section: PlanSectionKey, rowId: string) => string | null;
  deleteRow: (section: PlanSectionKey, rowId: string) => void;
  moveRowBlock: (
    sourceSection: PlanSectionKey,
    sourceIndex: number,
    destinationSection: PlanSectionKey,
    destinationIndex: number,
  ) => void;
  applyDropIntent: (intent: DropIntent) => void;
};

async function parseApiError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as ApiError;
    return data.error ?? "Unexpected API error.";
  } catch {
    return "Unexpected API error.";
  }
}

function findContiguousGroupIndicesForRow(rows: PlanRow[], rowIndex: number): number[] | null {
  const row = rows[rowIndex];
  if (!row?.groupId) {
    return null;
  }

  const indices = findGroupIndicesByGroupId(rows, row.groupId);
  if (indices.length < 2 || !isContiguousIndices(indices)) {
    return null;
  }

  return indices;
}

type RowBlock = {
  rows: PlanRow[];
};

function buildRowBlocks(rows: PlanRow[]): RowBlock[] {
  return buildPlanRowBlocks(rows).map((block) => ({
    rows: [...block.rows],
  }));
}

function flattenRowBlocks(blocks: RowBlock[]): PlanRow[] {
  return blocks.flatMap((block) => block.rows);
}

function normalizeStoreDocumentWithPlanData(
  document: EditorPlanDocument,
  updates: Partial<EditorPlanDocument["planData"]>,
): EditorPlanDocument {
  return normalizeSetMetaForDocument({
    ...document,
    planData: {
      ...document.planData,
      ...updates,
    },
  });
}

export const usePlanEditorStore = create<PlanEditorStoreState>((set, get) => ({
  document: null,
  isLoading: false,
  loadError: null,
  isSaving: false,
  saveError: null,
  setLoadError: (error) => set({ loadError: error }),
  setSaveError: (error) => set({ saveError: error }),
  clearDocument: () =>
    set({
      document: null,
      loadError: null,
      saveError: null,
    }),
  hydrateDocument: (payload, options) => {
    const parsed = parseApiPlanRecord(payload);
    if (!parsed.ok) {
      set({
        document: null,
        loadError: parsed.error,
      });
      return null;
    }

    const hydrated = toEditorPlanDocument(parsed.data);
    const expectedClientId = options?.expectedClientId;

    if (expectedClientId && hydrated.clientId !== expectedClientId) {
      set({
        document: null,
        loadError: "Selected plan belongs to a different client.",
      });
      return null;
    }

    set({
      document: normalizeSetMetaForDocument(hydrated),
      loadError: null,
    });

    return hydrated;
  },
  loadPlan: async (planId, options) => {
    set({
      isLoading: true,
      loadError: null,
    });

    try {
      const response = await fetch(`/api/plans/${planId}`, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        const message = await parseApiError(response);
        throw new Error(message);
      }

      const payload = (await response.json()) as unknown;
      return get().hydrateDocument(payload, options);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load plan.";
      set({
        document: null,
        loadError: message,
      });
      return null;
    } finally {
      set({ isLoading: false });
    }
  },
  savePlan: async () => {
    const document = get().document;
    if (!document) {
      set({ saveError: "No plan is loaded." });
      return null;
    }

    const serializedPlanData = toPersistedPlanData(document.planData);
    if (!serializedPlanData.ok) {
      set({ saveError: serializedPlanData.error });
      return null;
    }

    set({
      isSaving: true,
      saveError: null,
    });

    try {
      const response = await fetch(`/api/plans/${document.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          planData: serializedPlanData.data,
        }),
      });

      if (!response.ok) {
        const message = await parseApiError(response);
        throw new Error(message);
      }

      const payload = (await response.json()) as unknown;
      const hydrated = get().hydrateDocument(payload, {
        expectedClientId: document.clientId,
      });

      if (!hydrated) {
        set({ saveError: "Saved, but failed to hydrate updated plan data." });
        return null;
      }

      set({ saveError: null });
      return hydrated;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save plan.";
      set({ saveError: message });
      return null;
    } finally {
      set({ isSaving: false });
    }
  },
  updateRowField: (section, rowId, field, value) =>
    set((state) => {
      if (!state.document) {
        return state;
      }

      const rows = state.document.planData[section];
      const targetRow = rows.find((row) => row.rowId === rowId) ?? null;

      if (
        section === "workout" &&
        field === "restTimeSeconds" &&
        targetRow?.groupId
      ) {
        const normalizedRestTimeSeconds = parseNonNegativeInteger(value) ?? 0;
        const groupId = targetRow.groupId;

        return {
          document: normalizeStoreDocumentWithPlanData(state.document, {
            setMeta: {
              ...state.document.planData.setMeta,
              [groupId]: normalizePlanGroupMeta(state.document.planData.setMeta[groupId], {
                groupSet: 1,
                restTimeSeconds: normalizedRestTimeSeconds,
              }),
            },
          }),
        };
      }

      const nextRows = rows.map((row) => {
        if (row.rowId !== rowId) {
          return row;
        }

        if (field === "restTimeSeconds") {
          const parsedRestTimeSeconds = parseNonNegativeInteger(value);
          return {
            ...row,
            restTimeSeconds: parsedRestTimeSeconds ?? 0,
          };
        }

        if (field === "singleSet") {
          const parsedSingleSet = parseIntegerAtLeast(value, 1);
          return {
            ...row,
            singleSet: parsedSingleSet ?? 1,
          };
        }

        return {
          ...row,
          [field]: value,
        };
      });

      return {
        document: normalizeStoreDocumentWithPlanData(state.document, {
          [section]: nextRows,
        }),
      };
    }),
  updateGroupSet: (groupId, groupSet) =>
    set((state) => {
      if (!state.document || !groupId.trim()) {
        return state;
      }

      const normalizedGroupSet = parseIntegerAtLeast(groupSet, 1) ?? 1;

      return {
        document: normalizeStoreDocumentWithPlanData(state.document, {
          setMeta: {
            ...state.document.planData.setMeta,
            [groupId]: normalizePlanGroupMeta(state.document.planData.setMeta[groupId], {
              groupSet: normalizedGroupSet,
              restTimeSeconds: 0,
            }),
          },
        }),
      };
    }),
  applyExerciseSnapshotToRow: (section, rowId, exercise) =>
    set((state) => {
      if (!state.document) {
        return state;
      }

      const rows = state.document.planData[section];
      const nextRows = rows.map((row) => {
        if (row.rowId !== rowId) {
          return row;
        }

        return {
          ...row,
          name: exercise.name.trim(),
          singleSet: section === "warmup" ? 1 : (parseIntegerAtLeast(exercise.defaultSingleSet, 1) ?? 1),
          reps: exercise.defaultReps,
          restTimeSeconds: section === "warmup" ? 0 : exercise.restTimeSeconds,
          videoUrl: exercise.videoUrl ?? "",
          additionalInfo: exercise.additionalInfo ?? "",
        };
      });

      return {
        document: normalizeStoreDocumentWithPlanData(state.document, {
          [section]: nextRows,
        }),
      };
    }),
  linkRowWithNext: (section, rowId) =>
    set((state) => {
      const document = state.document;
      if (!document) {
        return state;
      }

      const rows = document.planData[section];
      const rowIndex = rows.findIndex((row) => row.rowId === rowId);
      if (rowIndex === -1 || rowIndex >= rows.length - 1) {
        return state;
      }

      const nextIndex = rowIndex + 1;
      const currentRow = rows[rowIndex];
      const nextRow = rows[nextIndex];
      if (!currentRow || !nextRow) {
        return state;
      }

      if (currentRow.groupId && nextRow.groupId && currentRow.groupId === nextRow.groupId) {
        return state;
      }

      const currentGroupId = currentRow.groupId;
      const nextGroupId = nextRow.groupId;
      const targetGroupId = currentGroupId ?? nextGroupId ?? createSetGroupId();
      const mergedAwayGroupIds = new Set<string>(
        [currentGroupId, nextGroupId].filter(
          (groupId): groupId is string => Boolean(groupId) && groupId !== targetGroupId,
        ),
      );
      const involvedGroupIds = Array.from(
        new Set(
          [currentGroupId, nextGroupId].filter(
            (groupId): groupId is string => typeof groupId === "string" && groupId.trim().length > 0,
          ),
        ),
      );

      const mergedGroupSet = Math.max(
        1,
        ...involvedGroupIds.map(
          (groupId) => parseIntegerAtLeast(document.planData.setMeta[groupId]?.groupSet, 1) ?? 1,
        ),
      );
      const mergedRestTimeSeconds =
        section === "workout"
          ? Math.max(
              ...[
                currentGroupId
                  ? parseNonNegativeInteger(
                      document.planData.setMeta[currentGroupId]?.restTimeSeconds,
                    ) ?? 0
                  : parseNonNegativeInteger(currentRow.restTimeSeconds) ?? 0,
                nextGroupId
                  ? parseNonNegativeInteger(
                      document.planData.setMeta[nextGroupId]?.restTimeSeconds,
                    ) ?? 0
                  : parseNonNegativeInteger(nextRow.restTimeSeconds) ?? 0,
              ],
            )
          : 0;

      const nextRows = rows.map((row, index) => {
        const rowGroupId = row.groupId;
        const rowBelongsToMergedGroup = rowGroupId
          ? rowGroupId === targetGroupId || mergedAwayGroupIds.has(rowGroupId)
          : false;
        const rowIsLinkedBoundary = index === rowIndex || index === nextIndex;

        if (rowBelongsToMergedGroup || rowIsLinkedBoundary) {
          return {
            ...row,
            restTimeSeconds: section === "workout" ? 0 : row.restTimeSeconds,
            groupId: targetGroupId,
          };
        }

        return row;
      });
      const nextSetMeta = { ...document.planData.setMeta };
      for (const groupId of mergedAwayGroupIds) {
        delete nextSetMeta[groupId];
      }
      nextSetMeta[targetGroupId] = normalizePlanGroupMeta(nextSetMeta[targetGroupId], {
        groupSet: mergedGroupSet,
        restTimeSeconds: mergedRestTimeSeconds,
      });

      return {
        document: normalizeStoreDocumentWithPlanData(document, {
          [section]: nextRows,
          setMeta: nextSetMeta,
        }),
      };
    }),
  unlinkSetByRow: (section, rowId) =>
    set((state) => {
      const document = state.document;
      if (!document) {
        return state;
      }

      const rows = document.planData[section];
      const rowIndex = rows.findIndex((row) => row.rowId === rowId);
      if (rowIndex === -1) {
        return state;
      }

      const row = rows[rowIndex];
      if (!row.groupId) {
        return state;
      }

      const groupId = row.groupId;
      const groupIndices = findContiguousGroupIndicesForRow(rows, rowIndex);
      if (!groupIndices) {
        return state;
      }

      const groupMetadata = normalizePlanGroupMeta(document.planData.setMeta[groupId], {
        groupSet: 1,
        restTimeSeconds: parseNonNegativeInteger(row.restTimeSeconds) ?? 0,
      });
      const restoredRestTimeSeconds = section === "workout" ? groupMetadata.restTimeSeconds : 0;
      const nextRows = [...rows];
      const [removedRow] = nextRows.splice(rowIndex, 1);
      if (!removedRow) {
        return state;
      }

      const remainingGroupIndices = findGroupIndicesByGroupId(nextRows, groupId);
      const shouldKeepGroup = hasContiguousGroupWithAtLeastTwoRows(nextRows, groupId);

      let updatedRows = nextRows;
      const nextSetMeta = { ...document.planData.setMeta };

      if (shouldKeepGroup) {
        updatedRows =
          section === "workout"
            ? updateGroupedWorkoutRowsToSharedRestTime(nextRows, groupId)
            : nextRows;
      } else {
        updatedRows = dissolveGroupRows(nextRows, groupId, section, restoredRestTimeSeconds);
        delete nextSetMeta[groupId];
      }

      const insertionIndex =
        remainingGroupIndices.length > 0
          ? remainingGroupIndices[remainingGroupIndices.length - 1] + 1
          : Math.min(rowIndex, updatedRows.length);
      updatedRows.splice(insertionIndex, 0, {
        ...removedRow,
        groupId: null,
        restTimeSeconds: restoredRestTimeSeconds,
      });

      return {
        document: normalizeStoreDocumentWithPlanData(document, {
          [section]: updatedRows,
          setMeta: nextSetMeta,
        }),
      };
    }),
  ungroupSetByGroupId: (section, groupId) =>
    set((state) => {
      const document = state.document;
      if (!document || !groupId.trim()) {
        return state;
      }

      const rows = document.planData[section];
      const hasGroupRows = rows.some((row) => row.groupId === groupId);
      if (!hasGroupRows) {
        return state;
      }

      const groupMeta = normalizePlanGroupMeta(document.planData.setMeta[groupId], {
        groupSet: 1,
        restTimeSeconds: 0,
      });
      const restoredRestTimeSeconds = section === "workout" ? groupMeta.restTimeSeconds : 0;
      const nextRows = dissolveGroupRows(rows, groupId, section, restoredRestTimeSeconds);

      const nextSetMeta = { ...document.planData.setMeta };
      delete nextSetMeta[groupId];

      return {
        document: normalizeStoreDocumentWithPlanData(document, {
          [section]: nextRows,
          setMeta: nextSetMeta,
        }),
      };
    }),
  deleteSetByGroupId: (section, groupId) =>
    set((state) => {
      const document = state.document;
      if (!document || !groupId.trim()) {
        return state;
      }

      const rows = document.planData[section];
      const nextRows = rows.filter((row) => row.groupId !== groupId);
      if (nextRows.length === rows.length) {
        return state;
      }

      const nextSetMeta = { ...document.planData.setMeta };
      delete nextSetMeta[groupId];

      const normalizedRows = normalizeSectionRowsForStore(nextRows);

      return {
        document: normalizeStoreDocumentWithPlanData(document, {
          [section]: normalizedRows,
          setMeta: nextSetMeta,
        }),
      };
    }),
  applyDropIntent: (intent) => {
    const document = get().document;
    if (!document) {
      return;
    }

    const operations = resolveDropIntentOperations(document.planData, intent);
    if (operations.length === 0) {
      return;
    }

    const store = get();
    operations.forEach((operation) => {
      if (operation.kind === "move-row-block") {
        store.moveRowBlock(
          operation.sourceSection,
          operation.sourceIndex,
          operation.destinationSection,
          operation.destinationIndex,
        );
        return;
      }

      if (operation.kind === "move-row-within-group") {
        store.moveRowWithinGroup(
          operation.section,
          operation.groupId,
          operation.sourceIndexInGroup,
          operation.destinationIndexInGroup,
        );
        return;
      }

      if (operation.kind === "move-row-to-destination") {
        store.moveRowToDestination(
          operation.sourceSection,
          operation.rowId,
          operation.destinationSection,
          operation.destination,
        );
        return;
      }

      store.linkRowWithNext(operation.section, operation.rowId);
    });
  },
  moveRowWithinGroup: (section, groupId, sourceIndexInGroup, destinationIndexInGroup) =>
    set((state) => {
      const document = state.document;
      if (!document || !groupId.trim()) {
        return state;
      }

      const rows = document.planData[section];
      const groupIndices = findGroupIndicesByGroupId(rows, groupId);
      if (groupIndices.length < 2) {
        return state;
      }

      if (
        sourceIndexInGroup < 0 ||
        destinationIndexInGroup < 0 ||
        sourceIndexInGroup >= groupIndices.length ||
        destinationIndexInGroup >= groupIndices.length ||
        sourceIndexInGroup === destinationIndexInGroup
      ) {
        return state;
      }

      const groupRows = groupIndices
        .map((index) => rows[index])
        .filter((row): row is PlanRow => Boolean(row));
      if (groupRows.length !== groupIndices.length) {
        return state;
      }

      const [movedRow] = groupRows.splice(sourceIndexInGroup, 1);
      if (!movedRow) {
        return state;
      }
      groupRows.splice(destinationIndexInGroup, 0, movedRow);

      const nextRows = [...rows];
      groupIndices.forEach((rowIndex, relativeIndex) => {
        const replacementRow = groupRows[relativeIndex];
        if (!replacementRow) {
          return;
        }
        nextRows[rowIndex] = replacementRow;
      });

      return {
        document: normalizeStoreDocumentWithPlanData(document, {
          [section]: nextRows,
        }),
      };
    }),
  moveRowToDestination: (sourceSection, rowId, destinationSection, destination) =>
    set((state) => {
      const document = state.document;
      if (!document) {
        return state;
      }

      const sourceRowsBase = stripSectionRowsForMove(document.planData[sourceSection]);
      const destinationRowsBase =
        sourceSection === destinationSection
          ? sourceRowsBase
          : stripSectionRowsForMove(document.planData[destinationSection]);
      const sourceRowIndex = sourceRowsBase.findIndex((row) => row.rowId === rowId);
      if (sourceRowIndex === -1) {
        return state;
      }

      const sourceRow = sourceRowsBase[sourceRowIndex];
      if (!sourceRow) {
        return state;
      }

      let detachedRow: PlanRow = { ...sourceRow };
      const nextSetMeta = { ...document.planData.setMeta };
      let nextSourceRows = [...sourceRowsBase];
      nextSourceRows.splice(sourceRowIndex, 1);

      const sourceGroupId = sourceRow.groupId;
      if (sourceGroupId) {
        const sourceGroupMeta = normalizePlanGroupMeta(nextSetMeta[sourceGroupId], {
          groupSet: 1,
          restTimeSeconds: parseNonNegativeInteger(sourceRow.restTimeSeconds) ?? 0,
        });
        detachedRow = {
          ...detachedRow,
          groupId: null,
          restTimeSeconds: sourceSection === "workout" ? sourceGroupMeta.restTimeSeconds : 0,
        };

        const shouldKeepGroup = hasContiguousGroupWithAtLeastTwoRows(nextSourceRows, sourceGroupId);

        if (shouldKeepGroup) {
          nextSourceRows =
            sourceSection === "workout"
              ? updateGroupedWorkoutRowsToSharedRestTime(nextSourceRows, sourceGroupId)
              : nextSourceRows;
        } else {
          nextSourceRows = dissolveGroupRows(
            nextSourceRows,
            sourceGroupId,
            sourceSection,
            sourceGroupMeta.restTimeSeconds,
          );
          delete nextSetMeta[sourceGroupId];
        }
      }

      const nextDestinationRows =
        sourceSection === destinationSection ? nextSourceRows : [...destinationRowsBase];

      if (destination.kind === "group") {
        const targetGroupId = destination.groupId.trim();
        if (!targetGroupId) {
          return state;
        }

        const destinationGroupIndices = findGroupIndicesByGroupId(nextDestinationRows, targetGroupId);
        if (destinationGroupIndices.length < 2 || !isContiguousIndices(destinationGroupIndices)) {
          return state;
        }

        const clampedGroupIndex = Math.max(
          0,
          Math.min(destination.indexInGroup, destinationGroupIndices.length),
        );
        const insertionIndex =
          clampedGroupIndex === destinationGroupIndices.length
            ? destinationGroupIndices[destinationGroupIndices.length - 1] + 1
            : destinationGroupIndices[clampedGroupIndex] ?? destinationGroupIndices[0] ?? nextDestinationRows.length;

        nextDestinationRows.splice(insertionIndex, 0, {
          ...detachedRow,
          groupId: targetGroupId,
          restTimeSeconds: 0,
        });
      } else {
        const destinationBlocks = buildRowBlocks(nextDestinationRows);
        const clampedBlockIndex = Math.max(
          0,
          Math.min(destination.blockIndex, destinationBlocks.length),
        );
        const insertionIndex = destinationBlocks
          .slice(0, clampedBlockIndex)
          .reduce((indexSum, block) => indexSum + block.rows.length, 0);

        nextDestinationRows.splice(insertionIndex, 0, {
          ...detachedRow,
          groupId: null,
          restTimeSeconds: destinationSection === "warmup" ? 0 : detachedRow.restTimeSeconds,
        });
      }

      const normalizedSourceRows = normalizeSectionRowsForStore(nextSourceRows);
      const normalizedDestinationRows = normalizeSectionRowsForStore(nextDestinationRows);

      if (sourceSection === destinationSection) {
        return {
          document: normalizeStoreDocumentWithPlanData(document, {
            [sourceSection]: normalizedDestinationRows,
            setMeta: nextSetMeta,
          }),
        };
      }

      return {
        document: normalizeStoreDocumentWithPlanData(document, {
          [sourceSection]: normalizedSourceRows,
          [destinationSection]: normalizedDestinationRows,
          setMeta: nextSetMeta,
        }),
      };
    }),
  insertRowBelow: (section, rowId) => {
    if (!get().document) {
      return null;
    }

    const insertedRow = createEmptyPlanRow();

    set((state) => {
      if (!state.document) {
        return state;
      }

      const rows = state.document.planData[section];
      const rowIndex = rows.findIndex((row) => row.rowId === rowId);
      const sourceRow = rowIndex === -1 ? null : rows[rowIndex] ?? null;
      const insertionIndex = rowIndex === -1 ? rows.length : rowIndex + 1;
      const insertedRowWithContext =
        sourceRow?.groupId
          ? {
              ...insertedRow,
              groupId: sourceRow.groupId,
              restTimeSeconds: 0,
            }
          : insertedRow;

      const nextRows = [...rows];
      nextRows.splice(insertionIndex, 0, insertedRowWithContext);

      return {
        document: normalizeStoreDocumentWithPlanData(state.document, {
          [section]: nextRows,
        }),
      };
    });

    return insertedRow.rowId;
  },
  deleteRow: (section, rowId) =>
    set((state) => {
      if (!state.document) {
        return state;
      }

      const rows = state.document.planData[section];
      const removedRow = rows.find((row) => row.rowId === rowId);
      if (!removedRow) {
        return state;
      }

      const remainingRows = rows.filter((row) => row.rowId !== rowId);
      let nextRows = remainingRows;
      let nextSetMeta = state.document.planData.setMeta;

      if (removedRow.groupId) {
        const removedGroupId = removedRow.groupId;
        const removedGroupMeta = normalizePlanGroupMeta(state.document.planData.setMeta[removedGroupId], {
          groupSet: 1,
          restTimeSeconds: parseNonNegativeInteger(removedRow.restTimeSeconds) ?? 0,
        });
        const remainingGroupRows = remainingRows.filter((row) => row.groupId === removedGroupId);

        if (remainingGroupRows.length < 2) {
          nextRows = dissolveGroupRows(
            remainingRows,
            removedGroupId,
            section,
            removedGroupMeta.restTimeSeconds,
          );
        } else if (section === "workout") {
          nextRows = updateGroupedWorkoutRowsToSharedRestTime(remainingRows, removedGroupId);
        }

        nextSetMeta = { ...state.document.planData.setMeta };
        if (remainingGroupRows.length < 2) {
          delete nextSetMeta[removedGroupId];
        } else {
          nextSetMeta[removedGroupId] = normalizePlanGroupMeta(nextSetMeta[removedGroupId], {
            groupSet: removedGroupMeta.groupSet,
            restTimeSeconds: removedGroupMeta.restTimeSeconds,
          });
        }
      }

      const normalizedRows = normalizeAdjacentGroupIds(nextRows);
      const hasAtLeastOneRealRow = normalizedRows.some(isRealRow);
      const nextEditableRows = hasAtLeastOneRealRow ? normalizedRows : [createEmptyPlanRow()];

      return {
        document: normalizeStoreDocumentWithPlanData(state.document, {
          [section]: nextEditableRows,
          setMeta: nextSetMeta,
        }),
      };
    }),
  moveRowBlock: (sourceSection, sourceIndex, destinationSection, destinationIndex) =>
    set((state) => {
      if (!state.document) {
        return state;
      }

      if (sourceIndex < 0 || destinationIndex < 0) {
        return state;
      }

      const sourceRows = stripSectionRowsForMove(state.document.planData[sourceSection]);
      const destinationRows =
        sourceSection === destinationSection
          ? sourceRows
          : stripSectionRowsForMove(state.document.planData[destinationSection]);

      const sourceBlocks = buildRowBlocks(sourceRows);
      if (sourceIndex >= sourceBlocks.length) {
        return state;
      }

      const [movedBlock] = sourceBlocks.splice(sourceIndex, 1);
      if (!movedBlock) {
        return state;
      }

      if (sourceSection === destinationSection) {
        const insertionIndex = Math.min(destinationIndex, sourceBlocks.length);
        sourceBlocks.splice(insertionIndex, 0, movedBlock);

        const nextRows = normalizeSectionRowsForStore(flattenRowBlocks(sourceBlocks));

        return {
          document: normalizeStoreDocumentWithPlanData(state.document, {
            [sourceSection]: nextRows,
          }),
        };
      }

      const destinationBlocks = buildRowBlocks(destinationRows);
      const insertionIndex = Math.min(destinationIndex, destinationBlocks.length);
      destinationBlocks.splice(insertionIndex, 0, movedBlock);

      const nextSourceRows = normalizeSectionRowsForStore(flattenRowBlocks(sourceBlocks));
      const nextDestinationRows = normalizeSectionRowsForStore(flattenRowBlocks(destinationBlocks));

      return {
        document: normalizeStoreDocumentWithPlanData(state.document, {
          [sourceSection]: nextSourceRows,
          [destinationSection]: nextDestinationRows,
        }),
      };
    }),
}));
