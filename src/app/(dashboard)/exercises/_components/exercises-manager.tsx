"use client";

import { useMemo, useState } from "react";

import { RestTimeInput } from "@/components/forms/rest-time-input";
import { ConfirmationModal } from "@/components/modals/confirmation-modal";
import { useLocale } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { formatRestTimeSeconds } from "@/lib/rest-time";
import type { ExerciseCatalogItem } from "@/lib/catalog-store";

import { useExercisesCatalog } from "../_hooks/use-exercises-catalog";
import {
  buildExercisePayload,
  EMPTY_EXERCISE_FORM,
  parseExercisesApiError,
  sortExercisesNewestFirst,
  toExerciseForm,
} from "../_lib/exercises-manager-helpers";
import type { ExerciseForm } from "../_types/exercises-manager-types";

export function ExercisesManager() {
  const { messages } = useLocale();
  const {
    exercises,
    isLoading,
    loadError,
    loadExercises,
    upsertExerciseCatalogItem,
    removeExerciseCatalogItem,
  } = useExercisesCatalog();

  const [createForm, setCreateForm] = useState<ExerciseForm>(EMPTY_EXERCISE_FORM);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ExerciseForm>(EMPTY_EXERCISE_FORM);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const sortedExercises = useMemo(() => sortExercisesNewestFirst(exercises), [exercises]);

  async function handleCreateExercise(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!createForm.name.trim()) {
      setCreateError(messages.exercises.errorNameRequired);
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      const response = await fetch("/api/exercises", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildExercisePayload(createForm)),
      });

      if (!response.ok) {
        const message = await parseExercisesApiError(response, messages.common.unexpectedApiError);
        throw new Error(message);
      }

      const created = (await response.json()) as ExerciseCatalogItem;
      upsertExerciseCatalogItem(created);
      setCreateForm(EMPTY_EXERCISE_FORM);
    } catch (error) {
      const message = error instanceof Error ? error.message : messages.exercises.errorCreateFailed;
      setCreateError(message);
    } finally {
      setIsCreating(false);
    }
  }

  function beginEdit(exercise: ExerciseCatalogItem) {
    setEditingId(exercise.id);
    setEditForm(toExerciseForm(exercise));
    setEditError(null);
    setDeleteError(null);
    setConfirmDeleteId(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm(EMPTY_EXERCISE_FORM);
    setEditError(null);
  }

  async function saveEdit(exerciseId: string) {
    if (!editForm.name.trim()) {
      setEditError(messages.exercises.errorNameRequired);
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);

    try {
      const response = await fetch(`/api/exercises/${exerciseId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildExercisePayload(editForm)),
      });

      if (!response.ok) {
        const message = await parseExercisesApiError(response, messages.common.unexpectedApiError);
        throw new Error(message);
      }

      const updated = (await response.json()) as ExerciseCatalogItem;
      upsertExerciseCatalogItem(updated);
      cancelEdit();
    } catch (error) {
      const message = error instanceof Error ? error.message : messages.exercises.errorUpdateFailed;
      setEditError(message);
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function deleteExercise(exerciseId: string) {
    setDeleteError(null);
    setIsDeletingId(exerciseId);

    try {
      const response = await fetch(`/api/exercises/${exerciseId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const message = await parseExercisesApiError(response, messages.common.unexpectedApiError);
        throw new Error(message);
      }

      removeExerciseCatalogItem(exerciseId);
      setConfirmDeleteId(null);

      if (editingId === exerciseId) {
        cancelEdit();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : messages.exercises.errorDeleteFailed;
      setDeleteError(message);
    } finally {
      setIsDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">{messages.exercises.newExerciseTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{messages.exercises.newExerciseDescription}</p>

        <form onSubmit={handleCreateExercise} className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1">
              <span className="text-sm font-medium">{messages.exercises.nameRequiredLabel}</span>
              <input
                value={createForm.name}
                onChange={(event) =>
                  setCreateForm((previous) => ({ ...previous, name: event.target.value }))
                }
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={messages.exercises.namePlaceholder}
                required
              />
            </label>

            <label className="space-y-1">
              <span className="text-sm font-medium">{messages.exercises.videoLinkOptionalLabel}</span>
              <input
                value={createForm.videoUrl}
                onChange={(event) =>
                  setCreateForm((previous) => ({ ...previous, videoUrl: event.target.value }))
                }
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={messages.exercises.videoPlaceholder}
              />
            </label>

            <label className="space-y-1">
              <span className="text-sm font-medium">{messages.exercises.defaultSingleSetLabel}</span>
              <RestTimeInput
                value={createForm.defaultSingleSet}
                minimum={1}
                onValueChange={(defaultSingleSet) =>
                  setCreateForm((previous) => ({ ...previous, defaultSingleSet }))
                }
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={messages.exercises.defaultSingleSetPlaceholder}
              />
            </label>

            <label className="space-y-1">
              <span className="text-sm font-medium">{messages.exercises.defaultRepsLabel}</span>
              <input
                value={createForm.defaultReps}
                onChange={(event) =>
                  setCreateForm((previous) => ({ ...previous, defaultReps: event.target.value }))
                }
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={messages.exercises.defaultRepsPlaceholder}
              />
            </label>

            <label className="space-y-1">
              <span className="text-sm font-medium">{messages.exercises.restTimeSecondsLabel}</span>
              <RestTimeInput
                value={createForm.restTimeSeconds}
                onValueChange={(restTimeSeconds) =>
                  setCreateForm((previous) => ({ ...previous, restTimeSeconds }))
                }
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                placeholder={messages.exercises.restTimeSecondsPlaceholder}
              />
            </label>
          </div>

          <label className="space-y-1">
            <span className="text-sm font-medium">{messages.exercises.additionalInfoLabel}</span>
            <textarea
              value={createForm.additionalInfo}
              onChange={(event) =>
                setCreateForm((previous) => ({ ...previous, additionalInfo: event.target.value }))
              }
              className="min-h-24 w-full rounded-md border border-border bg-background px-3 py-2 text-base"
              placeholder={messages.exercises.additionalInfoPlaceholder}
            />
          </label>

          <label className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3 py-2">
            <input
              type="checkbox"
              checked={createForm.isWarmupDefault}
              onChange={(event) =>
                setCreateForm((previous) => ({
                  ...previous,
                  isWarmupDefault: event.target.checked,
                }))
              }
              className="h-4 w-4"
            />
            <span className="text-sm">{messages.exercises.warmupDefaultLabel}</span>
          </label>

          {createError ? (
            <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {createError}
            </p>
          ) : null}

          <Button type="submit" disabled={isCreating}>
            {isCreating ? messages.exercises.creatingExercise : messages.exercises.createExercise}
          </Button>
        </form>
      </section>

      <section className="rounded-lg border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{messages.exercises.sectionTitle}</h2>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadExercises({ force: true })}
            disabled={isLoading}
          >
            {messages.common.refresh}
          </Button>
        </div>

        {isLoading ? <p className="mt-4 text-sm text-muted-foreground">{messages.exercises.loadingExercises}</p> : null}

        {!isLoading && loadError ? (
          <div className="mt-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            <p>{loadError}</p>
            <Button
              type="button"
              variant="secondary"
              className="mt-3"
              onClick={() => void loadExercises({ force: true })}
            >
              {messages.common.retry}
            </Button>
          </div>
        ) : null}

        {!isLoading && !loadError && sortedExercises.length === 0 ? (
          <p className="mt-4 rounded-md border border-dashed border-border px-3 py-5 text-sm text-muted-foreground">
            {messages.exercises.noExercisesYet}
          </p>
        ) : null}

        {!isLoading && !loadError && sortedExercises.length > 0 ? (
          <div className="mt-4 space-y-3">
            {sortedExercises.map((exercise) => {
              const isEditing = editingId === exercise.id;

              return (
                <article key={exercise.id} className="rounded-md border border-border p-4">
                  {!isEditing ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-semibold">{exercise.name}</h3>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button type="button" variant="outline" onClick={() => beginEdit(exercise)}>
                            {messages.exercises.editExercise}
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                              setConfirmDeleteId(exercise.id);
                              setDeleteError(null);
                            }}
                          >
                            {messages.exercises.deleteExercise}
                          </Button>
                        </div>
                      </div>

                      <dl className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                        <div>
                          <dt className="font-medium text-foreground">{messages.exercises.defaultSingleSetField}</dt>
                          <dd>{exercise.defaultSingleSet}</dd>
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">{messages.exercises.defaultRepsField}</dt>
                          <dd>{exercise.defaultReps || messages.common.notAvailable}</dd>
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">{messages.exercises.restTimeField}</dt>
                          <dd>{formatRestTimeSeconds(exercise.restTimeSeconds)}</dd>
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">{messages.exercises.warmupDefaultField}</dt>
                          <dd>{exercise.isWarmupDefault ? messages.common.yes : messages.common.no}</dd>
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">{messages.exercises.videoLinkField}</dt>
                          <dd>
                            {exercise.videoUrl ? (
                              <a
                                href={exercise.videoUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-primary underline"
                              >
                                {messages.exercises.openLink}
                              </a>
                            ) : (
                              messages.common.notAvailable
                            )}
                          </dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="font-medium text-foreground">{messages.exercises.additionalInfoField}</dt>
                          <dd>{exercise.additionalInfo || messages.common.notAvailable}</dd>
                        </div>
                      </dl>
                    </>
                  ) : (
                    <form
                      className="space-y-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void saveEdit(exercise.id);
                      }}
                    >
                      <div className="grid gap-3 md:grid-cols-2">
                        <label className="space-y-1">
                          <span className="text-sm font-medium">{messages.exercises.nameRequiredLabel}</span>
                          <input
                            value={editForm.name}
                            onChange={(event) =>
                              setEditForm((previous) => ({ ...previous, name: event.target.value }))
                            }
                            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                            required
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-sm font-medium">{messages.exercises.videoLinkOptionalLabel}</span>
                          <input
                            value={editForm.videoUrl}
                            onChange={(event) =>
                              setEditForm((previous) => ({
                                ...previous,
                                videoUrl: event.target.value,
                              }))
                            }
                            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-sm font-medium">{messages.exercises.defaultSingleSetLabel}</span>
                          <RestTimeInput
                            value={editForm.defaultSingleSet}
                            minimum={1}
                            onValueChange={(defaultSingleSet) =>
                              setEditForm((previous) => ({ ...previous, defaultSingleSet }))
                            }
                            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                            placeholder={messages.exercises.defaultSingleSetPlaceholder}
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-sm font-medium">{messages.exercises.defaultRepsLabel}</span>
                          <input
                            value={editForm.defaultReps}
                            onChange={(event) =>
                              setEditForm((previous) => ({
                                ...previous,
                                defaultReps: event.target.value,
                              }))
                            }
                            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-sm font-medium">{messages.exercises.restTimeSecondsLabel}</span>
                          <RestTimeInput
                            value={editForm.restTimeSeconds}
                            onValueChange={(restTimeSeconds) =>
                              setEditForm((previous) => ({ ...previous, restTimeSeconds }))
                            }
                            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                          />
                        </label>
                      </div>

                      <label className="space-y-1">
                        <span className="text-sm font-medium">{messages.exercises.additionalInfoLabel}</span>
                        <textarea
                          value={editForm.additionalInfo}
                          onChange={(event) =>
                            setEditForm((previous) => ({
                              ...previous,
                              additionalInfo: event.target.value,
                            }))
                          }
                          className="min-h-24 w-full rounded-md border border-border bg-background px-3 py-2 text-base"
                        />
                      </label>

                      <label className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3 py-2">
                        <input
                          type="checkbox"
                          checked={editForm.isWarmupDefault}
                          onChange={(event) =>
                            setEditForm((previous) => ({
                              ...previous,
                              isWarmupDefault: event.target.checked,
                            }))
                          }
                          className="h-4 w-4"
                        />
                        <span className="text-sm">{messages.exercises.warmupDefaultLabel}</span>
                      </label>

                      {editError ? (
                        <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                          {editError}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="submit" disabled={isSavingEdit}>
                          {isSavingEdit ? messages.common.savingProgress : messages.common.save}
                        </Button>
                        <Button type="button" variant="outline" onClick={cancelEdit} disabled={isSavingEdit}>
                          {messages.common.cancel}
                        </Button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        ) : null}

        {deleteError ? (
          <p className="mt-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {deleteError}
          </p>
        ) : null}
      </section>

      <ConfirmationModal
        isOpen={Boolean(confirmDeleteId)}
        title={messages.exercises.modalDeleteTitle}
        description={messages.exercises.modalDeleteDescription}
        confirmLabel={messages.exercises.deleteExercise}
        isConfirming={Boolean(confirmDeleteId && isDeletingId === confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) {
            void deleteExercise(confirmDeleteId);
          }
        }}
      />
    </div>
  );
}
