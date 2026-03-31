import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";

import type { PlanRow, PlanSectionKey } from "@/lib/editor-model";
import { buildPlanRowBlocks } from "@/lib/plan-row-blocks";

import { REM_IN_PX } from "./constants";
import type {
  GroupBlockMeta,
  RowGroupMeta,
  SectionRowBlock,
} from "./types";

export function createResolvedTableColumnStyles<TColumnKey extends string>(
  actionsWidthRem: number,
  columnWeights: Record<TColumnKey, number>,
  tableWidthPx: number,
  columnMinWidthRem: Record<TColumnKey, number>,
): {
  tableWidthPx: number;
  actions: CSSProperties;
  columns: Record<TColumnKey, CSSProperties>;
} {
  const actionsWidthPx = actionsWidthRem * REM_IN_PX;
  const baseTableWidthPx = Math.max(tableWidthPx, actionsWidthPx);
  const baseRemainingWidthPx = Math.max(baseTableWidthPx - actionsWidthPx, 0);

  const actions = {
    width: `${actionsWidthPx}px`,
    minWidth: `${actionsWidthPx}px`,
    maxWidth: `${actionsWidthPx}px`,
  } satisfies CSSProperties;

  const weightedColumns = Object.entries(columnWeights) as Array<[TColumnKey, number]>;
  const totalWeight = weightedColumns.reduce((sum, [, weight]) => sum + weight, 0);
  const minWidthPxByKey = new Map(
    weightedColumns.map(([columnKey]) => [columnKey, (columnMinWidthRem[columnKey] ?? 0) * REM_IN_PX]),
  );
  const minimumColumnsWidthPx = weightedColumns.reduce(
    (sum, [columnKey]) => sum + (minWidthPxByKey.get(columnKey) ?? 0),
    0,
  );
  const resolvedRemainingWidthPx = Math.max(baseRemainingWidthPx, minimumColumnsWidthPx);
  const distributableWidthPx = Math.max(resolvedRemainingWidthPx - minimumColumnsWidthPx, 0);
  const resolvedTableWidthPx = actionsWidthPx + resolvedRemainingWidthPx;

  const resolvedColumnWidthByKey = new Map<TColumnKey, number>();
  weightedColumns.forEach(([columnKey, weight]) => {
    const minWidthPx = minWidthPxByKey.get(columnKey) ?? 0;
    const distributedWidthPx =
      totalWeight > 0 ? distributableWidthPx * (weight / totalWeight) : 0;
    resolvedColumnWidthByKey.set(columnKey, minWidthPx + distributedWidthPx);
  });

  const columns = Object.fromEntries(
    weightedColumns.map(([columnKey]) => [
      columnKey,
      {
        width: `${resolvedColumnWidthByKey.get(columnKey) ?? 0}px`,
        minWidth: `${resolvedColumnWidthByKey.get(columnKey) ?? 0}px`,
        maxWidth: `${resolvedColumnWidthByKey.get(columnKey) ?? 0}px`,
      } satisfies CSSProperties,
    ]),
  ) as Record<TColumnKey, CSSProperties>;

  return { tableWidthPx: resolvedTableWidthPx, actions, columns };
}

type UseMeasuredTableWidthParams = {
  mobileMinWidthPx: number;
  desktopMinWidthPx: number;
  mobileBreakpointPx: number;
};

function resolveViewportMinWidth(params: UseMeasuredTableWidthParams): {
  isMobileViewport: boolean;
  minWidthPx: number;
} {
  const isMobileViewport =
    typeof window !== "undefined" ? window.innerWidth < params.mobileBreakpointPx : false;

  return {
    isMobileViewport,
    minWidthPx: isMobileViewport ? params.mobileMinWidthPx : params.desktopMinWidthPx,
  };
}

export function useMeasuredTableWidth(params: UseMeasuredTableWidthParams): {
  containerRef: RefObject<HTMLDivElement | null>;
  tableWidthPx: number;
  isMobileViewport: boolean;
} {
  const {
    mobileMinWidthPx,
    desktopMinWidthPx,
    mobileBreakpointPx,
  } = params;
  const containerRef = useRef<HTMLDivElement>(null);
  const initialViewport = resolveViewportMinWidth({
    mobileMinWidthPx,
    desktopMinWidthPx,
    mobileBreakpointPx,
  });
  const [tableWidthPx, setTableWidthPx] = useState(initialViewport.minWidthPx);
  const [isMobileViewport, setIsMobileViewport] = useState(initialViewport.isMobileViewport);

  useLayoutEffect(() => {
    const node = containerRef.current;
    if (!node) {
      return;
    }

    const updateWidth = () => {
      const viewport = resolveViewportMinWidth({
        mobileMinWidthPx,
        desktopMinWidthPx,
        mobileBreakpointPx,
      });
      setIsMobileViewport(viewport.isMobileViewport);
      setTableWidthPx(Math.max(viewport.minWidthPx, node.clientWidth));
    };

    updateWidth();

    const observer = new ResizeObserver(() => {
      updateWidth();
    });
    observer.observe(node);
    window.addEventListener("resize", updateWidth);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, [desktopMinWidthPx, mobileBreakpointPx, mobileMinWidthPx]);

  return {
    containerRef,
    tableWidthPx,
    isMobileViewport,
  };
}

export function buildRowGroupMeta(rows: PlanRow[]): Map<string, RowGroupMeta> {
  const rowGroupMeta = new Map<string, RowGroupMeta>();
  let index = 0;
  while (index < rows.length) {
    const row = rows[index];
    if (!row?.groupId) {
      index += 1;
      continue;
    }

    const groupId = row.groupId;
    const indices: number[] = [index];
    let nextIndex = index + 1;
    while (nextIndex < rows.length) {
      const nextRow = rows[nextIndex];
      if (!nextRow || nextRow.groupId !== groupId) {
        break;
      }
      indices.push(nextIndex);
      nextIndex += 1;
    }

    if (indices.length < 2) {
      index = nextIndex;
      continue;
    }

    const groupBlockMeta: GroupBlockMeta = {
      groupId,
      startIndex: indices[0],
      endIndex: indices[indices.length - 1],
      size: indices.length,
    };

    indices.forEach((groupedRowIndex, groupedIndex) => {
      const groupedRow = rows[groupedRowIndex];
      if (!groupedRow) {
        return;
      }

      rowGroupMeta.set(groupedRow.rowId, {
        ...groupBlockMeta,
        indexInGroup: groupedIndex,
        isTop: groupedIndex === 0,
        isBottom: groupedIndex === indices.length - 1,
      });
    });

    index = nextIndex;
  }

  return rowGroupMeta;
}

export function buildSectionRowBlocks(rows: PlanRow[]): SectionRowBlock[] {
  return buildPlanRowBlocks(rows).map((block) => {
    const rowIds = block.rows.map((row) => row.rowId);
    const blockId = block.isSet ? `set-${rowIds.join("-")}` : `row-${rowIds[0]}`;

    return {
      blockId,
      rows: block.rows,
      isSet: block.isSet,
    };
  });
}

export function getEditorRowSelector(section: PlanSectionKey, rowId: string): string {
  return `[data-editor-row-id="${section}:${rowId}"]`;
}

export function getSetLetter(index: number): string {
  let value = index;
  let letter = "";

  while (value >= 0) {
    letter = String.fromCharCode(65 + (value % 26)) + letter;
    value = Math.floor(value / 26) - 1;
  }

  return letter;
}

export function buildGroupDisplayIndexById(rowBlocks: SectionRowBlock[]): Map<string, number> {
  const mapping = new Map<string, number>();
  let currentIndex = 0;
  rowBlocks.forEach((block) => {
    if (!block.isSet) {
      return;
    }
    const groupId = block.rows[0]?.groupId;
    if (!groupId || mapping.has(groupId)) {
      return;
    }
    mapping.set(groupId, currentIndex);
    currentIndex += 1;
  });
  return mapping;
}
