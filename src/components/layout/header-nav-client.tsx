"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dumbbell, ListChecks, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/providers/locale-provider";
import { withTranslationKeyPreview } from "@/lib/locale";

import { LanguageSwitcher } from "./language-switcher";

type HeaderNavClientProps = {
  isAuthenticated: boolean;
  logoutAction: () => Promise<{ ok: boolean; redirectTo: string | null }>;
};

export function HeaderNavClient({ isAuthenticated, logoutAction }: HeaderNavClientProps) {
  const { isTranslationKeyPreviewMode, messages } = useLocale();
  const router = useRouter();

  const navItems = [
    { href: "/clients", label: messages.header.clients, icon: Users },
    { href: "/exercises", label: messages.header.exercises, icon: ListChecks },
    { href: "/editor", label: messages.header.planEditor, icon: Dumbbell },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center justify-between gap-1 px-3 sm:gap-2 sm:px-6 lg:px-8">
        <Link
          href={withTranslationKeyPreview("/editor", isTranslationKeyPreviewMode)}
          className="max-w-24 truncate text-sm font-semibold sm:max-w-none sm:text-base"
        >
          {messages.header.appTitle}
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <nav className="flex items-center gap-0.5 sm:gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={withTranslationKeyPreview(item.href, isTranslationKeyPreviewMode)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-base text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:px-3"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <LanguageSwitcher />

          {isAuthenticated ? (
            <form
              action={async () => {
                const result = await logoutAction();
                if (result.ok && result.redirectTo) {
                  router.replace(withTranslationKeyPreview(result.redirectTo, isTranslationKeyPreviewMode));
                  router.refresh();
                }
              }}
            >
              <Button type="submit" size="sm" variant="secondary" className="min-h-11 px-2 text-base sm:px-3">
                {messages.header.logout}
              </Button>
            </form>
          ) : (
            <Button asChild size="sm" variant="secondary" className="min-h-11 px-2 text-base sm:px-3">
              <Link href={withTranslationKeyPreview("/login", isTranslationKeyPreviewMode)}>
                {messages.header.login}
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
