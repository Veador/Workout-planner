import type { AppLocale } from "@/lib/locale";

export const TABLE_COLUMN_CONFIG = {
  warmup: {
    exercise: 10,
    reps: 8,
    video: 3,
  },
  workout: {
    exercise: 8,
    sets: 3,
    reps: 5,
    additionalInfo: 5,
    restTime: 3,
    video: 3,
  },
} as const;

export const TABLE_ACTIONS_WIDTH_REM = {
  mobile: 6.75,
  desktop: 7.5,
} as const;

export const TABLE_COLUMN_MIN_WIDTH_REM = {
  warmup: {
    exercise: 11,
    reps: 6.5,
    video: 8,
  },
  workout: {
    exercise: 11,
    reps: 6.5,
    sets: 5,
    restTime: 5.5,
    additionalInfo: 7.5,
    video: 7.5,
  },
} as const;

export const EDITOR_TABLE_MOBILE_BREAKPOINT_PX = 768;
export const EDITOR_TABLE_MIN_WIDTH_PX = {
  warmup: {
    mobile: 540,
    desktop: 680,
  },
  workout: {
    mobile: 820,
    desktop: 860,
  },
} as const;

export const REM_IN_PX = 16;
export const BACK_GUARD_HISTORY_STATE_KEY = "__wpEditorBackGuard";

export const PDF_LANGUAGE_LABELS: Record<AppLocale, string> = {
  en: "EN",
  ru: "RU",
  pl: "PL",
};

export const PDF_EXPORT_LOCALES: AppLocale[] = ["en", "ru", "pl"];
