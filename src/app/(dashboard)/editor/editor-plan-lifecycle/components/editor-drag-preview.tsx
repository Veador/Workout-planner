import type { LocaleMessages } from "@/lib/locale";

import type { PlanDndOverlayPreview } from "../dnd/dnd-types";

function PreviewCell({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  const normalizedValue =
    typeof value === "string" ? value.trim() : Number.isFinite(value) ? String(value) : "";

  return (
    <div className="min-w-0 rounded border border-border/80 bg-background/95 px-1.5 py-1 sm:px-2 sm:py-1.5">
      <p className="truncate text-[9px] uppercase tracking-wide text-muted-foreground sm:text-[10px]">
        {label}
      </p>
      <p className="truncate text-xs font-medium text-foreground sm:text-sm">{normalizedValue || "-"}</p>
    </div>
  );
}

export function EditorDragPreview({
  preview,
  editorMessages,
}: {
  preview: PlanDndOverlayPreview;
  editorMessages: LocaleMessages["editor"];
}) {
  if (preview.kind === "row") {
    const rowPreviewWidth = preview.section === "workout" ? "min(94vw, 980px)" : "min(94vw, 860px)";

    return (
      <div style={{ width: rowPreviewWidth }}>
        <div className="rounded-lg border border-border bg-card/95 p-1.5 shadow-lg backdrop-blur-[1px] sm:p-2">
          {preview.section === "workout" ? (
            <div className="grid grid-cols-[2.3fr_1.1fr_0.8fr_0.9fr_1.2fr_1fr] gap-1 sm:grid-cols-[2.7fr_1.2fr_1.1fr_1fr_1.6fr_1.2fr] sm:gap-2">
              <PreviewCell label={editorMessages.tableExercise} value={preview.row.name} />
              <PreviewCell label={editorMessages.tableReps} value={preview.row.reps} />
              <PreviewCell label={editorMessages.tableSets} value={preview.row.singleSet} />
              <PreviewCell label={editorMessages.tableRestTimeSeconds} value={preview.row.restTimeSeconds} />
              <PreviewCell label={editorMessages.tableAdditionalInfo} value={preview.row.additionalInfo} />
              <PreviewCell label={editorMessages.tableVideoLink} value={preview.row.videoUrl} />
            </div>
          ) : (
            <div className="grid grid-cols-[2.3fr_1.4fr_1.2fr] gap-1 sm:grid-cols-[3fr_2fr_1.5fr] sm:gap-2">
              <PreviewCell label={editorMessages.tableExercise} value={preview.row.name} />
              <PreviewCell label={editorMessages.tableReps} value={preview.row.reps} />
              <PreviewCell label={editorMessages.tableVideoLink} value={preview.row.videoUrl} />
            </div>
          )}
        </div>
      </div>
    );
  }

  const groupPreviewWidth = preview.section === "workout" ? "min(92vw, 980px)" : "min(92vw, 860px)";

  return (
    <div style={{ width: groupPreviewWidth }}>
      <div className="rounded-lg border border-border bg-card/95 p-2 shadow-lg backdrop-blur-[1px]">
        <div className="flex items-center justify-between rounded-md border border-border/80 bg-muted/40 px-2 py-1.5">
          <p className="truncate text-sm font-semibold">{preview.groupLabel}</p>
          {preview.section === "workout" ? (
            <div className="ml-2 flex shrink-0 gap-1.5">
              <span className="rounded border border-border/80 bg-background/95 px-2 py-0.5 text-xs">
                {editorMessages.tableSets}: {preview.groupSet}
              </span>
              <span className="rounded border border-border/80 bg-background/95 px-2 py-0.5 text-xs">
                {editorMessages.tableRestTimeSeconds}: {preview.restTimeSeconds}
              </span>
            </div>
          ) : null}
        </div>

        <div className="mt-2 space-y-1.5">
          {preview.rows.slice(0, 6).map((row) => (
            <div
              key={row.rowId}
              className="grid min-w-0 grid-cols-[1.8fr_1fr] gap-2 rounded border border-border/80 bg-background/95 px-2 py-1.5"
            >
              <PreviewCell label={editorMessages.tableExercise} value={row.name} />
              <PreviewCell label={editorMessages.tableReps} value={row.reps} />
            </div>
          ))}
          {preview.rows.length > 6 ? (
            <p className="px-1 text-xs text-muted-foreground">+{preview.rows.length - 6}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
