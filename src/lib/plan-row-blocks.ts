export type GroupablePlanRow = {
  groupId: string | null;
};

export type PlanRowBlock<T extends GroupablePlanRow> = {
  rows: T[];
  isSet: boolean;
};

export function buildPlanRowBlocks<T extends GroupablePlanRow>(rows: T[]): PlanRowBlock<T>[] {
  const blocks: PlanRowBlock<T>[] = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!row) {
      continue;
    }

    if (row.groupId) {
      const blockRows: T[] = [row];
      let nextIndex = index + 1;
      while (nextIndex < rows.length) {
        const nextRow = rows[nextIndex];
        if (!nextRow || nextRow.groupId !== row.groupId) {
          break;
        }
        blockRows.push(nextRow);
        nextIndex += 1;
      }

      blocks.push({
        rows: blockRows,
        isSet: blockRows.length > 1,
      });

      index = nextIndex - 1;
      continue;
    }

    blocks.push({
      rows: [row],
      isSet: false,
    });
  }

  return blocks;
}
