import { enMessages } from "./en";
import { plMessages } from "./pl";
import { ruMessages } from "./ru";
import type { LocaleMessages } from "./types";

export { type LocaleMessages } from "./types";

export const SUPPORTED_LOCALES = ["en", "ru", "pl"] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = "en";
export const LOCALE_STORAGE_KEY = "workout-planner.locale";
export const LOCALE_COOKIE_KEY = "workout-planner.locale";
export const TRANSLATION_KEYS_QUERY_PARAM = "translationkeys";
export const TRANSLATION_KEYS_ENABLED_VALUE = "1";

const MESSAGES_BY_LOCALE: Record<AppLocale, LocaleMessages> = {
  en: enMessages,
  ru: ruMessages,
  pl: plMessages,
};

const PREVIEW_MESSAGES_BY_LOCALE: Partial<Record<AppLocale, LocaleMessages>> = {};

interface MessagesDictionary {
  [key: string]: string | MessagesDictionary;
}

function buildPreviewMessages(source: MessagesDictionary, prefix = ""): MessagesDictionary {
  const preview: MessagesDictionary = {};

  Object.entries(source).forEach(([key, value]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    preview[key] =
      typeof value === "string"
        ? fullKey
        : buildPreviewMessages(value as MessagesDictionary, fullKey);
  });

  return preview;
}

function getPreviewMessages(locale: AppLocale): LocaleMessages {
  const cached = PREVIEW_MESSAGES_BY_LOCALE[locale];
  if (cached) {
    return cached;
  }

  const preview = buildPreviewMessages(MESSAGES_BY_LOCALE[locale] as unknown as MessagesDictionary);
  const typedPreview = preview as unknown as LocaleMessages;
  PREVIEW_MESSAGES_BY_LOCALE[locale] = typedPreview;
  return typedPreview;
}

export function resolveAppLocale(value: unknown): AppLocale {
  return typeof value === "string" && SUPPORTED_LOCALES.includes(value as AppLocale)
    ? (value as AppLocale)
    : DEFAULT_LOCALE;
}

type SearchParamValue = string | string[] | null | undefined;

type SearchParamsSource =
  | { get: (name: string) => string | null }
  | Record<string, SearchParamValue>
  | null
  | undefined;

function normalizeSearchParamValue(value: SearchParamValue): string | undefined {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0] : undefined;
  }

  return undefined;
}

function hasGetMethod(source: SearchParamsSource): source is { get: (name: string) => string | null } {
  if (!source || typeof source !== "object") {
    return false;
  }

  return "get" in source && typeof (source as { get?: unknown }).get === "function";
}

function readSearchParam(source: SearchParamsSource, key: string): string | undefined {
  if (!source) {
    return undefined;
  }

  if (hasGetMethod(source)) {
    return normalizeSearchParamValue(source.get(key));
  }

  return normalizeSearchParamValue((source as Record<string, SearchParamValue>)[key]);
}

export function isTranslationKeyPreviewMode(source: SearchParamsSource): boolean {
  const translationKeysValue = readSearchParam(source, TRANSLATION_KEYS_QUERY_PARAM);
  return translationKeysValue === TRANSLATION_KEYS_ENABLED_VALUE;
}

export function withTranslationKeyPreview(href: string, isPreviewMode: boolean): string {
  if (!isPreviewMode) {
    return href;
  }

  if (!href || href.startsWith("#")) {
    return href;
  }

  const url = new URL(href, "http://localhost");
  url.searchParams.set(TRANSLATION_KEYS_QUERY_PARAM, TRANSLATION_KEYS_ENABLED_VALUE);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function getLocaleMessages(
  locale: AppLocale,
  options?: { previewKeys?: boolean },
): LocaleMessages {
  const normalizedLocale = resolveAppLocale(locale);
  if (options?.previewKeys) {
    return getPreviewMessages(normalizedLocale);
  }
  return MESSAGES_BY_LOCALE[normalizedLocale] ?? MESSAGES_BY_LOCALE[DEFAULT_LOCALE];
}

export function interpolateMessage(
  template: string,
  variables: Record<string, string | number | null | undefined>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = variables[key];
    return value === null || value === undefined ? "" : String(value);
  });
}
