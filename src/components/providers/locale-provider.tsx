"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

import {
  getLocaleMessages,
  LOCALE_COOKIE_KEY,
  LOCALE_STORAGE_KEY,
  isTranslationKeyPreviewMode,
  type AppLocale,
  type LocaleMessages,
} from "@/lib/locale";

type LocaleContextValue = {
  locale: AppLocale;
  messages: LocaleMessages;
  isTranslationKeyPreviewMode: boolean;
  setLocale: (locale: AppLocale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

type LocaleProviderProps = {
  children: ReactNode;
  initialLocale: AppLocale;
};

export function LocaleProvider({ children, initialLocale }: LocaleProviderProps) {
  const [locale, setLocale] = useState<AppLocale>(initialLocale);
  const searchParams = useSearchParams();
  const isKeyPreviewMode = isTranslationKeyPreviewMode(searchParams);

  useEffect(() => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.cookie = `${LOCALE_COOKIE_KEY}=${encodeURIComponent(locale)}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      messages: getLocaleMessages(locale, { previewKeys: isKeyPreviewMode }),
      isTranslationKeyPreviewMode: isKeyPreviewMode,
      setLocale,
    }),
    [isKeyPreviewMode, locale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale must be used inside LocaleProvider.");
  }

  return context;
}
