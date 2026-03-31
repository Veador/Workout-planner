import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import type { EditorPlanDocument } from "@/lib/editor-model";

import { BACK_GUARD_HISTORY_STATE_KEY } from "../constants";
import {
  createSavedPlanSnapshot,
  isBackGuardHistoryState,
  isEditorRoutePath,
  toInternalRelativeHref,
} from "../helpers";
import type { PendingLeaveAction, SavedPlanSnapshot } from "../types";

type UseUnsavedChangesGuardParams = {
  loadedPlan: EditorPlanDocument | null;
  currentPlanDataSignature: string | null;
  lastSavedSnapshot: SavedPlanSnapshot | null;
  setLastSavedSnapshot: Dispatch<SetStateAction<SavedPlanSnapshot | null>>;
  hydratePlan: (
    payload: unknown,
    options?: {
      expectedClientId?: string;
    },
  ) => EditorPlanDocument | null;
  setSelectedPlanId: (planId: string | null) => void;
  setSaveError: (error: string | null) => void;
  setPlanError: (error: string | null) => void;
  setExportError: (error: string | null) => void;
  savePlan: () => Promise<EditorPlanDocument | null>;
  pathname: string;
  currentEditorHref: string;
  pushRoute: (href: string) => void;
};

type UseUnsavedChangesGuardResult = {
  isDirty: boolean;
  isUnsavedChangesModalOpen: boolean;
  isGuardActionPending: boolean;
  stayOnPageButtonRef: RefObject<HTMLButtonElement | null>;
  runGuardedAction: (action: PendingLeaveAction) => void;
  handleStayOnPage: () => void;
  handleLeaveWithoutSaving: () => void;
  handleSaveAndLeave: () => Promise<void>;
};

export function useUnsavedChangesGuard({
  loadedPlan,
  currentPlanDataSignature,
  lastSavedSnapshot,
  setLastSavedSnapshot,
  hydratePlan,
  setSelectedPlanId,
  setSaveError,
  setPlanError,
  setExportError,
  savePlan,
  pathname,
  currentEditorHref,
  pushRoute,
}: UseUnsavedChangesGuardParams): UseUnsavedChangesGuardResult {
  const stayOnPageButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusedElementRef = useRef<HTMLElement | null>(null);
  const [isUnsavedChangesModalOpen, setIsUnsavedChangesModalOpen] = useState(false);
  const [isGuardActionPending, setIsGuardActionPending] = useState(false);
  const pendingLeaveActionRef = useRef<PendingLeaveAction | null>(null);
  const shouldOpenUnsavedModalRef = useRef(false);
  const openUnsavedModalTimeoutRef = useRef<number | null>(null);
  const bypassUnsavedGuardRef = useRef(false);
  const backGuardArmedRef = useRef(false);
  const editorHrefRef = useRef(pathname);

  const isDirty = useMemo(() => {
    if (!loadedPlan || !currentPlanDataSignature) {
      return false;
    }

    if (!lastSavedSnapshot || lastSavedSnapshot.planId !== loadedPlan.id) {
      return false;
    }

    return currentPlanDataSignature !== lastSavedSnapshot.serializedPlanData;
  }, [currentPlanDataSignature, lastSavedSnapshot, loadedPlan]);

  const runWithHistoryBypass = useCallback((action: () => void) => {
    bypassUnsavedGuardRef.current = true;
    try {
      action();
    } finally {
      window.setTimeout(() => {
        bypassUnsavedGuardRef.current = false;
      }, 0);
    }
  }, []);

  const armBackHistoryGuard = useCallback(() => {
    if (typeof window === "undefined" || backGuardArmedRef.current) {
      return;
    }

    runWithHistoryBypass(() => {
      const nextState = {
        ...(window.history.state && typeof window.history.state === "object"
          ? (window.history.state as Record<string, unknown>)
          : {}),
        [BACK_GUARD_HISTORY_STATE_KEY]: true,
      };
      window.history.pushState(nextState, "", editorHrefRef.current);
    });

    backGuardArmedRef.current = true;
  }, [runWithHistoryBypass]);

  const discardUnsavedChangesInMemory = useCallback(() => {
    if (!loadedPlan || !lastSavedSnapshot || lastSavedSnapshot.planId !== loadedPlan.id) {
      return;
    }

    const restored = hydratePlan(lastSavedSnapshot.payload, {
      expectedClientId: lastSavedSnapshot.payload.clientId,
    });
    if (!restored) {
      return;
    }

    setSelectedPlanId(restored.id);
    setSaveError(null);
    setPlanError(null);
    setExportError(null);
  }, [
    hydratePlan,
    lastSavedSnapshot,
    loadedPlan,
    setExportError,
    setPlanError,
    setSaveError,
    setSelectedPlanId,
  ]);

  const executePendingLeaveAction = useCallback(async () => {
    const pendingAction = pendingLeaveActionRef.current;
    pendingLeaveActionRef.current = null;
    backGuardArmedRef.current = false;
    shouldOpenUnsavedModalRef.current = false;
    if (openUnsavedModalTimeoutRef.current) {
      window.clearTimeout(openUnsavedModalTimeoutRef.current);
      openUnsavedModalTimeoutRef.current = null;
    }
    setIsUnsavedChangesModalOpen(false);

    if (!pendingAction) {
      return;
    }

    bypassUnsavedGuardRef.current = true;
    try {
      await pendingAction.run();
    } finally {
      window.setTimeout(() => {
        bypassUnsavedGuardRef.current = false;
      }, 0);
    }
  }, []);

  const queuePendingLeaveAction = useCallback((action: PendingLeaveAction) => {
    pendingLeaveActionRef.current = action;
    shouldOpenUnsavedModalRef.current = true;

    if (openUnsavedModalTimeoutRef.current) {
      return;
    }

    openUnsavedModalTimeoutRef.current = window.setTimeout(() => {
      openUnsavedModalTimeoutRef.current = null;
      if (!shouldOpenUnsavedModalRef.current || !pendingLeaveActionRef.current) {
        return;
      }

      shouldOpenUnsavedModalRef.current = false;
      setIsUnsavedChangesModalOpen(true);
    }, 0);
  }, []);

  const runGuardedAction = useCallback(
    (action: PendingLeaveAction) => {
      if (!isDirty) {
        void action.run();
        return;
      }

      queuePendingLeaveAction(action);
    },
    [isDirty, queuePendingLeaveAction],
  );

  const handleStayOnPage = useCallback(() => {
    pendingLeaveActionRef.current = null;
    shouldOpenUnsavedModalRef.current = false;
    if (openUnsavedModalTimeoutRef.current) {
      window.clearTimeout(openUnsavedModalTimeoutRef.current);
      openUnsavedModalTimeoutRef.current = null;
    }
    setIsUnsavedChangesModalOpen(false);
    setIsGuardActionPending(false);
  }, []);

  const handleLeaveWithoutSaving = useCallback(() => {
    setIsGuardActionPending(false);
    discardUnsavedChangesInMemory();
    void executePendingLeaveAction();
  }, [discardUnsavedChangesInMemory, executePendingLeaveAction]);

  const handleSaveAndLeave = useCallback(async () => {
    setIsGuardActionPending(true);

    if (!loadedPlan) {
      await executePendingLeaveAction();
      setIsGuardActionPending(false);
      return;
    }

    const saved = await savePlan();
    if (!saved) {
      setIsGuardActionPending(false);
      return;
    }

    const savedSnapshot = createSavedPlanSnapshot(saved);
    if (savedSnapshot) {
      setLastSavedSnapshot(savedSnapshot);
    }

    setSelectedPlanId(saved.id);
    await executePendingLeaveAction();
    setIsGuardActionPending(false);
  }, [executePendingLeaveAction, loadedPlan, savePlan, setLastSavedSnapshot, setSelectedPlanId]);

  const queueRouteNavigation = useCallback(
    (targetHref: string) => {
      queuePendingLeaveAction({
        run: () => {
          pushRoute(targetHref);
        },
      });
    },
    [pushRoute, queuePendingLeaveAction],
  );

  const attemptRouteNavigation = useCallback(
    (targetHref: string) => {
      if (!isDirty) {
        pushRoute(targetHref);
        return;
      }

      queueRouteNavigation(targetHref);
    },
    [isDirty, pushRoute, queueRouteNavigation],
  );

  useEffect(() => {
    editorHrefRef.current = currentEditorHref;
  }, [currentEditorHref]);

  useEffect(() => {
    if (!loadedPlan) {
      setLastSavedSnapshot(null);
      pendingLeaveActionRef.current = null;
      shouldOpenUnsavedModalRef.current = false;
      if (openUnsavedModalTimeoutRef.current) {
        window.clearTimeout(openUnsavedModalTimeoutRef.current);
        openUnsavedModalTimeoutRef.current = null;
      }
      setIsUnsavedChangesModalOpen(false);
      setIsGuardActionPending(false);
      return;
    }

    if (lastSavedSnapshot?.planId === loadedPlan.id) {
      return;
    }

    setLastSavedSnapshot(createSavedPlanSnapshot(loadedPlan));
  }, [lastSavedSnapshot?.planId, loadedPlan, setLastSavedSnapshot]);

  useEffect(() => {
    if (!isEditorRoutePath(pathname)) {
      return;
    }

    if (isDirty) {
      armBackHistoryGuard();
    }
  }, [
    armBackHistoryGuard,
    isDirty,
    pathname,
  ]);

  useEffect(() => {
    if (!isDirty) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isDirty]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (bypassUnsavedGuardRef.current) {
        return;
      }

      if (event.defaultPrevented || event.button !== 0) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      const closestAnchor = target.closest("a[href]");
      if (!(closestAnchor instanceof HTMLAnchorElement)) {
        return;
      }

      if (closestAnchor.hasAttribute("download")) {
        return;
      }

      if (closestAnchor.target && closestAnchor.target !== "_self") {
        return;
      }

      const hrefAttribute = closestAnchor.getAttribute("href");
      if (!hrefAttribute) {
        return;
      }

      const targetHref = toInternalRelativeHref(closestAnchor.href || hrefAttribute);
      if (!targetHref) {
        return;
      }

      const targetUrl = new URL(targetHref, window.location.origin);
      if (isEditorRoutePath(targetUrl.pathname)) {
        return;
      }

      event.preventDefault();
      attemptRouteNavigation(targetHref);
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, [attemptRouteNavigation]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const attemptedPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;

      if (bypassUnsavedGuardRef.current) {
        if (backGuardArmedRef.current && !isBackGuardHistoryState(event.state)) {
          backGuardArmedRef.current = false;
        }
        editorHrefRef.current = attemptedPath;
        return;
      }

      if (!isEditorRoutePath(window.location.pathname)) {
        editorHrefRef.current = attemptedPath;
        return;
      }

      if (!isDirty) {
        // Dirty mode uses a synthetic top history entry. When clean, consume it lazily
        // on the next Back press instead of mutating history during Save.
        if (backGuardArmedRef.current && !isBackGuardHistoryState(event.state)) {
          backGuardArmedRef.current = false;
          runWithHistoryBypass(() => {
            window.history.back();
          });
          return;
        }

        editorHrefRef.current = attemptedPath;
        return;
      }

      if (!backGuardArmedRef.current) {
        editorHrefRef.current = attemptedPath;
        return;
      }

      if (isBackGuardHistoryState(event.state)) {
        editorHrefRef.current = attemptedPath;
        return;
      }

      queuePendingLeaveAction({
        run: () => {
          runWithHistoryBypass(() => {
            window.history.go(-2);
          });
        },
      });

      runWithHistoryBypass(() => {
        const nextState = {
          ...(window.history.state && typeof window.history.state === "object"
            ? (window.history.state as Record<string, unknown>)
            : {}),
          [BACK_GUARD_HISTORY_STATE_KEY]: true,
        };
        window.history.pushState(nextState, "", editorHrefRef.current);
      });
      backGuardArmedRef.current = true;
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isDirty, queuePendingLeaveAction, runWithHistoryBypass]);

  useEffect(() => {
    const originalPushState = window.history.pushState;
    const originalReplaceState = window.history.replaceState;

    const createGuardedHistoryMethod = <T extends History["pushState"] | History["replaceState"]>(
      original: T,
    ) =>
      ((...args: Parameters<T>) => {
        if (!isDirty || bypassUnsavedGuardRef.current) {
          original.apply(window.history, args as unknown as Parameters<typeof originalPushState>);
          return;
        }

        const maybeUrl = args[2];
        if (!maybeUrl) {
          original.apply(window.history, args as unknown as Parameters<typeof originalPushState>);
          return;
        }

        const targetHref = toInternalRelativeHref(String(maybeUrl));
        if (!targetHref) {
          original.apply(window.history, args as unknown as Parameters<typeof originalPushState>);
          return;
        }

        const targetUrl = new URL(targetHref, window.location.origin);
        if (isEditorRoutePath(targetUrl.pathname)) {
          original.apply(window.history, args as unknown as Parameters<typeof originalPushState>);
          return;
        }

        queueRouteNavigation(targetHref);
      }) as T;

    window.history.pushState = createGuardedHistoryMethod(originalPushState);
    window.history.replaceState = createGuardedHistoryMethod(originalReplaceState);

    return () => {
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
    };
  }, [isDirty, queueRouteNavigation]);

  useEffect(() => {
    if (!isUnsavedChangesModalOpen) {
      return;
    }

    previousFocusedElementRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    stayOnPageButtonRef.current?.focus();

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isGuardActionPending) {
        handleStayOnPage();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("keydown", handleEscape);
      previousFocusedElementRef.current?.focus();
    };
  }, [handleStayOnPage, isGuardActionPending, isUnsavedChangesModalOpen]);

  useEffect(() => {
    return () => {
      if (openUnsavedModalTimeoutRef.current) {
        window.clearTimeout(openUnsavedModalTimeoutRef.current);
      }
    };
  }, []);

  return {
    isDirty,
    isUnsavedChangesModalOpen,
    isGuardActionPending,
    stayOnPageButtonRef,
    runGuardedAction,
    handleStayOnPage,
    handleLeaveWithoutSaving,
    handleSaveAndLeave,
  };
}
