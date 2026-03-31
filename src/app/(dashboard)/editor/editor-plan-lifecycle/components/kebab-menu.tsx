import { MoreVertical } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type KebabAction = {
  label: string;
  onSelect: () => void;
};

type KebabMenuPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

export function KebabMenu({
  actions,
  srLabel,
}: {
  actions: KebabAction[];
  srLabel: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<KebabMenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const canRenderPortal = typeof window !== "undefined" && typeof document !== "undefined";

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) {
      return;
    }

    const rect = trigger.getBoundingClientRect();
    const menuWidth = Math.max(184, Math.ceil(rect.width));
    const viewportPadding = 8;
    const menuItemHeight = 40;
    const estimatedHeight = actions.length * menuItemHeight + 8;
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
    const spaceAbove = rect.top - viewportPadding;
    const placeAbove = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      120,
      Math.min(
        320,
        placeAbove ? spaceAbove - 6 : spaceBelow - 6,
      ),
    );
    const left = Math.max(
      viewportPadding,
      Math.min(rect.right - menuWidth, window.innerWidth - viewportPadding - menuWidth),
    );
    const top = placeAbove
      ? Math.max(viewportPadding, rect.top - Math.min(estimatedHeight, maxHeight) - 6)
      : Math.min(window.innerHeight - viewportPadding - menuItemHeight, rect.bottom + 6);

    setMenuPosition({
      top,
      left,
      width: menuWidth,
      maxHeight,
    });
  }, [actions.length]);

  useLayoutEffect(() => {
    if (!isOpen) {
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
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }

      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }

      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="flex h-11 w-11 items-center justify-center rounded-md border border-border bg-background text-foreground"
        onClick={() => setIsOpen((previous) => !previous)}
      >
        <span className="sr-only">{srLabel}</span>
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      {canRenderPortal && isOpen && menuPosition
        ? createPortal(
            <div
              ref={menuRef}
              className="z-30 overflow-auto rounded-md border border-border bg-card p-1 shadow-lg"
              style={{
                position: "fixed",
                top: menuPosition.top,
                left: menuPosition.left,
                width: menuPosition.width,
                maxHeight: menuPosition.maxHeight,
              }}
            >
              {actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  className="flex h-10 w-full items-center rounded px-2 text-left text-sm hover:bg-muted"
                  onClick={() => {
                    action.onSelect();
                    setIsOpen(false);
                  }}
                >
                  {action.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
