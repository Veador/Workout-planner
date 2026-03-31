"use client";

import { Globe } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useLocale } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { SUPPORTED_LOCALES, type AppLocale } from "@/lib/locale";

const LANGUAGE_LABEL: Record<AppLocale, string> = {
  en: "EN",
  ru: "RU",
  pl: "PL",
};

export function LanguageSwitcher() {
  const { locale, setLocale, messages } = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div className="relative inline-block" ref={containerRef}>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="min-h-11 min-w-11 gap-2 text-base"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={messages.header.language}
        onClick={() => setIsOpen((current) => !current)}
      >
        <Globe className="h-4 w-4" aria-hidden />
        <span>{LANGUAGE_LABEL[locale]}</span>
      </Button>

      {isOpen ? (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-full rounded-md border border-border bg-card p-1 shadow-md"
          role="menu"
          aria-label={messages.header.language}
        >
          {SUPPORTED_LOCALES.map((option) => (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-checked={locale === option}
              className="flex min-h-11 w-full items-center rounded-sm px-3 text-left text-base hover:bg-muted"
              onClick={() => {
                setLocale(option);
                setIsOpen(false);
              }}
            >
              {LANGUAGE_LABEL[option]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
