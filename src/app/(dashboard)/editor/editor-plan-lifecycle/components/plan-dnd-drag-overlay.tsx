import { DragOverlay } from "@dnd-kit/core";

import type { LocaleMessages } from "@/lib/locale";

import type { PlanDndOverlayPreview } from "../dnd/dnd-types";
import { EditorDragPreview } from "./editor-drag-preview";

export function PlanDndDragOverlay({
  preview,
  editorMessages,
}: {
  preview: PlanDndOverlayPreview | null;
  editorMessages: LocaleMessages["editor"];
}) {
  return (
    <DragOverlay dropAnimation={null} zIndex={85}>
      {preview ? (
        <div className="pointer-events-none">
          <EditorDragPreview preview={preview} editorMessages={editorMessages} />
        </div>
      ) : null}
    </DragOverlay>
  );
}
