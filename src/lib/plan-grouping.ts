export type GroupableRow = {
  groupId: string | null;
};

export function collectGroupIndicesById<T extends GroupableRow>(rows: T[]): Map<string, number[]> {
  const groupIndexMap = new Map<string, number[]>();

  rows.forEach((row, index) => {
    if (!row.groupId) {
      return;
    }

    const existing = groupIndexMap.get(row.groupId);
    if (existing) {
      existing.push(index);
      return;
    }

    groupIndexMap.set(row.groupId, [index]);
  });

  return groupIndexMap;
}

export function isContiguousIndices(indices: number[]): boolean {
  for (let index = 1; index < indices.length; index += 1) {
    if (indices[index] !== indices[index - 1] + 1) {
      return false;
    }
  }

  return true;
}

export function collectAdjacentGroupIds<T extends GroupableRow>(rows: T[]): Set<string> {
  const validGroupIds = new Set<string>();
  const groupIndexMap = collectGroupIndicesById(rows);

  groupIndexMap.forEach((indices, groupId) => {
    if (indices.length < 2) {
      return;
    }

    if (isContiguousIndices(indices)) {
      validGroupIds.add(groupId);
    }
  });

  return validGroupIds;
}

export function normalizeAdjacentGroupIds<T extends GroupableRow>(rows: T[]): T[] {
  const validGroupIds = collectAdjacentGroupIds(rows);

  return rows.map((row) => {
    if (!row.groupId || validGroupIds.has(row.groupId)) {
      return row;
    }

    return {
      ...row,
      groupId: null,
    };
  });
}

export function findGroupIndicesByGroupId<T extends GroupableRow>(
  rows: T[],
  groupId: string,
): number[] {
  const indices: number[] = [];

  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index]?.groupId === groupId) {
      indices.push(index);
    }
  }

  return indices;
}

export function hasContiguousGroupWithAtLeastTwoRows<T extends GroupableRow>(
  rows: T[],
  groupId: string,
): boolean {
  const groupIndices = findGroupIndicesByGroupId(rows, groupId);
  return groupIndices.length >= 2 && isContiguousIndices(groupIndices);
}
