"use client";

import type { ReactNode } from "react";

import { useLocale } from "@/components/providers/locale-provider";
import { type LocaleMessages } from "@/lib/locale";
import { cn } from "@/lib/utils";

type PageShellProps = {
  title?: string;
  description?: string;
  titleKey?: keyof LocaleMessages["pages"];
  descriptionKey?: keyof LocaleMessages["pages"];
  mobilePadding?: "default" | "compact";
  children?: ReactNode;
};

export function PageShell({
  title,
  description,
  titleKey,
  descriptionKey,
  mobilePadding = "default",
  children,
}: PageShellProps) {
  const { messages } = useLocale();

  const resolvedTitle = titleKey ? messages.pages[titleKey] : (title ?? "");
  const resolvedDescription = descriptionKey ? messages.pages[descriptionKey] : (description ?? "");

  return (
    <section
      className={cn(
        "mx-auto w-full max-w-5xl py-6 sm:px-6 lg:px-8",
        mobilePadding === "compact" ? "px-2" : "px-4",
      )}
    >
      <header className="mb-6 rounded-lg border border-border bg-card p-4 sm:p-5">
        <h1 className="text-2xl font-semibold text-card-foreground">{resolvedTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{resolvedDescription}</p>
      </header>
      {children}
    </section>
  );
}
