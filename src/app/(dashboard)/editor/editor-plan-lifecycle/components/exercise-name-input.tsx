import { Pencil } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import type { ExerciseCatalogItem } from "@/lib/catalog-store";
import { cn } from "@/lib/utils";

type ExerciseNameInputProps = {
  value: string;
  placeholder: string;
  editLabel: string;
  exercises: ExerciseCatalogItem[];
  onChange: (value: string) => void;
  onSelectExercise: (exercise: ExerciseCatalogItem) => void;
  onInputFocus?: () => void;
  onInputBlur?: () => void;
};

type SuggestionMenuPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

export function ExerciseNameInput({
  value,
  placeholder,
  editLabel,
  exercises,
  onChange,
  onSelectExercise,
  onInputFocus,
  onInputBlur,
}: ExerciseNameInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuPosition, setMenuPosition] = useState<SuggestionMenuPosition | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);
  const skipNextInputFocusVisibilityRef = useRef(false);

  const matchingExercises = useMemo(() => {
    const normalized = value.trim().toLowerCase();

    const matches = exercises.filter((exercise) => {
      const exerciseName = exercise.name.trim();
      if (!exerciseName) {
        return false;
      }

      if (!normalized) {
        return true;
      }

      return exerciseName.toLowerCase().includes(normalized);
    });

    return matches.slice(0, 8);
  }, [exercises, value]);

  useEffect(() => {
    if (matchingExercises.length === 0) {
      if (highlightedIndex !== -1) {
        setHighlightedIndex(-1);
      }
      return;
    }

    if (highlightedIndex < matchingExercises.length) {
      return;
    }

    setHighlightedIndex(0);
  }, [highlightedIndex, matchingExercises.length]);

  function selectExercise(exercise: ExerciseCatalogItem) {
    onSelectExercise(exercise);
    setIsOpen(false);
    setHighlightedIndex(-1);
  }

  const focusInputAtEnd = useCallback(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    input.focus();
    const end = input.value.length;
    input.setSelectionRange(end, end);
  }, []);

  function startEditing() {
    // Entering edit mode from the pencil should not trigger row-level scroll management.
    skipNextInputFocusVisibilityRef.current = true;
    setIsEditing(true);
    window.requestAnimationFrame(() => {
      focusInputAtEnd();
    });
  }

  const updateMenuPosition = useCallback(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    const rect = input.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const viewportMargin = 8;
    const gap = 4;
    const menuMaxHeight = 288;
    const rowHeightEstimate = 44;
    const estimatedHeight = Math.min(
      menuMaxHeight,
      Math.max(rowHeightEstimate, matchingExercises.length * rowHeightEstimate),
    );
    const spaceBelow = viewportHeight - rect.bottom - viewportMargin;
    const spaceAbove = rect.top - viewportMargin;
    const placeAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      132,
      Math.min(menuMaxHeight, placeAbove ? spaceAbove - gap : spaceBelow - gap),
    );
    const width = Math.min(rect.width, viewportWidth - viewportMargin * 2);
    const left = Math.min(
      Math.max(rect.left, viewportMargin),
      viewportWidth - viewportMargin - width,
    );
    const top = placeAbove
      ? Math.max(viewportMargin, rect.top - Math.min(estimatedHeight, maxHeight) - gap)
      : Math.min(viewportHeight - viewportMargin - rowHeightEstimate, rect.bottom + gap);

    setMenuPosition({
      top,
      left,
      width,
      maxHeight,
    });
  }, [matchingExercises.length]);

  useLayoutEffect(() => {
    if (!isOpen || matchingExercises.length === 0) {
      setMenuPosition(null);
      return;
    }

    updateMenuPosition();

    const handleViewportChange = () => {
      updateMenuPosition();
    };

    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);
    window.visualViewport?.addEventListener("resize", handleViewportChange);
    window.visualViewport?.addEventListener("scroll", handleViewportChange);

    return () => {
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
      window.visualViewport?.removeEventListener("resize", handleViewportChange);
      window.visualViewport?.removeEventListener("scroll", handleViewportChange);
    };
  }, [isOpen, matchingExercises.length, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }

      if (inputRef.current?.contains(target)) {
        return;
      }

      if (menuRef.current?.contains(target)) {
        return;
      }

      setIsOpen(false);
      setHighlightedIndex(-1);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [isOpen]);

  const canRenderPortal = typeof window !== "undefined" && typeof document !== "undefined";

  return (
    <>
      <div className="relative h-11 overflow-hidden rounded-md border border-border bg-background focus-within:ring-2 focus-within:ring-primary">
        {isEditing ? (
          <input
            ref={inputRef}
            value={value}
            onFocus={() => {
              setIsOpen(true);
              if (skipNextInputFocusVisibilityRef.current) {
                skipNextInputFocusVisibilityRef.current = false;
                return;
              }
              onInputFocus?.();
            }}
            onBlur={() => {
              setIsOpen(false);
              setHighlightedIndex(-1);
              setIsEditing(false);
              skipNextInputFocusVisibilityRef.current = false;
              onInputBlur?.();
            }}
            onChange={(event) => {
              onChange(event.target.value);
              setIsOpen(true);
              setHighlightedIndex(-1);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setIsOpen(false);
                setHighlightedIndex(-1);
                setIsEditing(false);
                return;
              }

              if (matchingExercises.length === 0) {
                return;
              }

              if (event.key === "ArrowDown") {
                event.preventDefault();
                setIsOpen(true);
                setHighlightedIndex((previous) =>
                  previous < 0 ? 0 : (previous + 1) % matchingExercises.length,
                );
                return;
              }

              if (event.key === "ArrowUp") {
                event.preventDefault();
                setIsOpen(true);
                setHighlightedIndex(
                  (previous) =>
                    previous < 0
                      ? matchingExercises.length - 1
                      : (previous - 1 + matchingExercises.length) % matchingExercises.length,
                );
                return;
              }

              if (event.key === "Enter" && isOpen && highlightedIndex >= 0) {
                event.preventDefault();
                const selected = matchingExercises[highlightedIndex];
                if (selected) {
                  selectExercise(selected);
                }
              }
            }}
            className="h-full w-full overflow-hidden border-0 bg-transparent px-3 pr-16 text-base outline-none"
            placeholder={placeholder}
          />
        ) : (
          <button
            type="button"
            onClick={() => onInputFocus?.()}
            onFocus={() => onInputFocus?.()}
            onBlur={() => onInputBlur?.()}
            className="h-full w-full overflow-hidden border-0 bg-transparent px-3 pr-16 text-left text-base"
          >
            <span
              className={cn(
                "block truncate",
                value.trim() ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {value.trim() || placeholder}
            </span>
          </button>
        )}

        <button
          type="button"
          className="absolute right-0 top-0 z-[1] flex h-11 w-11 items-center justify-center bg-transparent text-muted-foreground focus-visible:outline-none"
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={startEditing}
        >
          <span className="sr-only">{editLabel}</span>
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {canRenderPortal && isEditing && isOpen && matchingExercises.length > 0 && menuPosition
        ? createPortal(
            <ul
              ref={menuRef}
              className="z-30 overflow-auto rounded-md border border-border bg-card shadow-lg"
              style={{
                position: "fixed",
                top: menuPosition.top,
                left: menuPosition.left,
                width: menuPosition.width,
                maxHeight: menuPosition.maxHeight,
              }}
            >
              {matchingExercises.map((exercise, index) => (
                <li key={exercise.id}>
                  <button
                    type="button"
                    className={cn(
                      "flex h-11 w-full items-center px-3 text-left text-base",
                      index === highlightedIndex ? "bg-muted" : "hover:bg-muted",
                    )}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      selectExercise(exercise);
                    }}
                  >
                    {exercise.name}
                  </button>
                </li>
              ))}
            </ul>,
            document.body,
          )
        : null}
    </>
  );
}
