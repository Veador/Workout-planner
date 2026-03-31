import { PageShell } from "@/components/layout/page-shell";

import { ClientsManager } from "./_components/clients-manager";

export default function ClientsPage() {
  return (
    <PageShell titleKey="clientsTitle" descriptionKey="clientsDescription">
      <ClientsManager />
    </PageShell>
  );
}
