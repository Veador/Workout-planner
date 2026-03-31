import { PageShell } from "@/components/layout/page-shell";

import { ExercisesManager } from "./_components/exercises-manager";

export default function ExercisesPage() {
  return (
    <PageShell titleKey="exercisesTitle" descriptionKey="exercisesDescription">
      <ExercisesManager />
    </PageShell>
  );
}
