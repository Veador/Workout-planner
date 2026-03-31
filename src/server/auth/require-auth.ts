import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { runtimeDebugLog } from "@/server/diagnostics/runtime-debug";

export async function requireAuth() {
  runtimeDebugLog("auth.requireAuth.start");
  const session = await auth();
  const trainerId = typeof session?.user?.id === "string" ? session.user.id : null;
  runtimeDebugLog("auth.requireAuth.session_resolved", {
    hasUser: Boolean(session?.user),
    trainerId,
  });

  if (!session?.user) {
    runtimeDebugLog("auth.requireAuth.redirect_login");
    redirect("/login");
  }

  return session;
}
