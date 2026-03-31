"use client";

import { useEffect, useState, type InputHTMLAttributes } from "react";

type RestTimeInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "inputMode" | "value" | "onChange"
> & {
  value: number;
  minimum?: number;
  onValueChange: (value: number) => void;
};

function normalizeMinimumValue(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    return 0;
  }

  return value;
}

function normalizeCommittedValue(value: number, minimum: number): number {
  if (!Number.isSafeInteger(value) || value < minimum) {
    return minimum;
  }

  return value;
}

function normalizeDraftToCommittedValue(draft: string, minimum: number): number {
  if (!draft) {
    return minimum;
  }

  if (!/^\d+$/.test(draft)) {
    return minimum;
  }

  const parsed = Number(draft);
  return Number.isSafeInteger(parsed) && parsed >= minimum ? parsed : minimum;
}

export function RestTimeInput({
  value,
  minimum = 0,
  onValueChange,
  onBlur,
  onFocus,
  ...props
}: RestTimeInputProps) {
  const normalizedMinimum = normalizeMinimumValue(minimum);
  const [isEditing, setIsEditing] = useState(false);
  const [draftValue, setDraftValue] = useState(() => String(normalizeCommittedValue(value, normalizedMinimum)));

  useEffect(() => {
    if (!isEditing) {
      setDraftValue(String(normalizeCommittedValue(value, normalizedMinimum)));
    }
  }, [isEditing, normalizedMinimum, value]);

  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={draftValue}
      onFocus={(event) => {
        setIsEditing(true);
        onFocus?.(event);
      }}
      onChange={(event) => {
        const nextDraft = event.target.value;
        if (!/^\d*$/.test(nextDraft)) {
          return;
        }

        setDraftValue(nextDraft);

        if (nextDraft === "") {
          return;
        }

        const parsed = Number(nextDraft);
        if (!Number.isSafeInteger(parsed) || parsed < normalizedMinimum) {
          return;
        }

        const nextValue = normalizeCommittedValue(parsed, normalizedMinimum);
        if (nextValue !== normalizeCommittedValue(value, normalizedMinimum)) {
          onValueChange(nextValue);
        }
      }}
      onBlur={(event) => {
        const normalized = normalizeDraftToCommittedValue(draftValue, normalizedMinimum);
        if (normalized !== normalizeCommittedValue(value, normalizedMinimum)) {
          onValueChange(normalized);
        }
        setDraftValue(String(normalized));
        setIsEditing(false);
        onBlur?.(event);
      }}
    />
  );
}
