import { PageShell } from "@/components/layout/page-shell";
import { EditorPlanLifecycle } from "./plan-editor";

export default function EditorPage() {
  return (
    <PageShell
      titleKey="editorTitle"
      descriptionKey="editorDescription"
      mobilePadding="compact"
    >
      <EditorPlanLifecycle />
    </PageShell>
  );
}
