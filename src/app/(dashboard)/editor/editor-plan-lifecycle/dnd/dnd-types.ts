import type { PlanRow, PlanSectionKey } from "@/lib/editor-model";

export type PlanDndOverlayPreview =
  | {
      kind: "row";
      section: PlanSectionKey;
      row: PlanRow;
    }
  | {
      kind: "group";
      section: PlanSectionKey;
      groupId: string;
      groupLabel: string;
      rows: PlanRow[];
      groupSet: number;
      restTimeSeconds: number;
    };
