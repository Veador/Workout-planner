import { auth, signOut } from "@/auth";
import { HeaderNavClient } from "@/components/layout/header-nav-client";

type LogoutActionResult = {
  ok: boolean;
  redirectTo: string | null;
};

export async function AppHeader() {
  const session = await auth();

  async function logoutAction(): Promise<LogoutActionResult> {
    "use server";

    await signOut({
      redirect: false,
      redirectTo: "/login",
    });

    return {
      ok: true,
      redirectTo: "/login",
    };
  }

  return <HeaderNavClient isAuthenticated={Boolean(session?.user)} logoutAction={logoutAction} />;
}
