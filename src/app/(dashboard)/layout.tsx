import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { requireAuth } from "@/server/auth/require-auth";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireAuth();

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader />
      <main>{children}</main>
    </div>
  );
}
