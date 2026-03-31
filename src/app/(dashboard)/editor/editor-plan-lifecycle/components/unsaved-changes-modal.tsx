import { createPortal } from "react-dom";
import type { RefObject } from "react";

import { Button } from "@/components/ui/button";
import { type LocaleMessages } from "@/lib/locale";

type UnsavedChangesModalProps = {
  isOpen: boolean;
  isGuardActionPending: boolean;
  stayOnPageButtonRef: RefObject<HTMLButtonElement | null>;
  editorMessages: LocaleMessages["editor"];
  commonMessages: LocaleMessages["common"];
  onStayOnPage: () => void;
  onLeaveWithoutSaving: () => void;
  onSaveAndLeave: () => Promise<void> | void;
};

export function UnsavedChangesModal({
  isOpen,
  isGuardActionPending,
  stayOnPageButtonRef,
  editorMessages,
  commonMessages,
  onStayOnPage,
  onLeaveWithoutSaving,
  onSaveAndLeave,
}: UnsavedChangesModalProps) {
  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex min-h-dvh w-screen items-center justify-center bg-black/40 px-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isGuardActionPending) {
          onStayOnPage();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        aria-describedby="unsaved-changes-description"
        className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-lg"
      >
        <h3 id="unsaved-changes-title" className="text-lg font-semibold">
          {editorMessages.unsavedChangesTitle}
        </h3>
        <p id="unsaved-changes-description" className="mt-2 text-sm text-muted-foreground">
          {editorMessages.unsavedChangesDescription}
        </p>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button
            ref={stayOnPageButtonRef}
            type="button"
            variant="outline"
            onClick={onStayOnPage}
            disabled={isGuardActionPending}
          >
            {editorMessages.unsavedChangesStay}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={onLeaveWithoutSaving}
            disabled={isGuardActionPending}
          >
            {editorMessages.unsavedChangesLeaveWithoutSaving}
          </Button>
          <Button
            type="button"
            onClick={() => void onSaveAndLeave()}
            disabled={isGuardActionPending}
          >
            {isGuardActionPending
              ? commonMessages.savingProgress
              : editorMessages.unsavedChangesSaveAndLeave}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
