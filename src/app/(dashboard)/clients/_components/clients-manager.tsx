"use client";

import { ChevronDown, ChevronRight, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ConfirmationModal } from "@/components/modals/confirmation-modal";
import { useLocale } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { interpolateMessage } from "@/lib/locale";
import type { ClientCatalogItem } from "@/lib/catalog-store";

import { useClientsCatalog } from "../_hooks/use-clients-catalog";
import {
  buildClientPayload,
  EMPTY_CLIENT_FORM,
  formatClientDate,
  isClientNameValid,
  NEW_CLIENT_ROW_ID,
  parseClientsApiError,
  sortClientsNewestFirst,
  sortPlansNewestFirst,
  toClientForm,
} from "../_lib/clients-manager-helpers";
import type { ClientForm, ClientsConfirmationState } from "../_types/clients-manager-types";

export function ClientsManager() {
  const { messages } = useLocale();
  const {
    clients,
    isLoading,
    loadError,
    loadClients,
    upsertClientCatalogItem,
    removeClientCatalogItem,
  } = useClientsCatalog();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ClientForm>(EMPTY_CLIENT_FORM);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [newClientForm, setNewClientForm] = useState<ClientForm | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [confirmationState, setConfirmationState] = useState<ClientsConfirmationState>(null);
  const [isDeletingClientId, setIsDeletingClientId] = useState<string | null>(null);
  const [isDeletingPlanId, setIsDeletingPlanId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const newClientInputRef = useRef<HTMLInputElement | null>(null);
  const hasAutoFocusedNewClientRef = useRef(false);

  useEffect(() => {
    if (editingId !== NEW_CLIENT_ROW_ID || !newClientForm) {
      hasAutoFocusedNewClientRef.current = false;
      return;
    }

    if (hasAutoFocusedNewClientRef.current) {
      return;
    }

    hasAutoFocusedNewClientRef.current = true;

    const id = window.requestAnimationFrame(() => {
      newClientInputRef.current?.focus();
      newClientInputRef.current?.select();
    });

    return () => {
      window.cancelAnimationFrame(id);
    };
  }, [editingId, newClientForm]);

  const sortedClients = useMemo(
    () =>
      sortClientsNewestFirst(clients).map((client) => ({
          ...client,
          plans: sortPlansNewestFirst(client.plans),
        })),
    [clients],
  );

  const hasRows = sortedClients.length > 0 || Boolean(newClientForm);

  function toggleExpanded(clientId: string) {
    setExpandedIds((previous) => {
      if (previous.includes(clientId)) {
        return previous.filter((id) => id !== clientId);
      }

      return [...previous, clientId];
    });
  }

  function beginEdit(client: ClientCatalogItem) {
    setEditingId(client.id);
    setEditForm(toClientForm(client));
    setEditError(null);
    setCreateError(null);
    setDeleteError(null);
    setConfirmationState(null);
    setNewClientForm(null);
    setExpandedIds((previous) => (previous.includes(client.id) ? previous : [...previous, client.id]));
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm(EMPTY_CLIENT_FORM);
    setEditError(null);
  }

  function beginCreateRow() {
    setEditingId(NEW_CLIENT_ROW_ID);
    setNewClientForm(EMPTY_CLIENT_FORM);
    setCreateError(null);
    setEditError(null);
    setDeleteError(null);
    setConfirmationState(null);
  }

  function cancelCreateRow() {
    setEditingId(null);
    setNewClientForm(null);
    setCreateError(null);
  }

  async function saveEdit(clientId: string) {
    if (!isClientNameValid(editForm)) {
      setEditError(messages.clients.errorNameRequired);
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);

    try {
      const response = await fetch(`/api/clients/${clientId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildClientPayload(editForm)),
      });

      if (!response.ok) {
        const message = await parseClientsApiError(response, messages.common.unexpectedApiError);
        throw new Error(message);
      }

      const updated = (await response.json()) as Omit<ClientCatalogItem, "plans">;
      const current = clients.find((client) => client.id === updated.id);
      const next: ClientCatalogItem = {
        ...updated,
        plans: sortPlansNewestFirst(current?.plans ?? []),
      };

      upsertClientCatalogItem(next);
      cancelEdit();
    } catch (error) {
      const message = error instanceof Error ? error.message : messages.clients.errorUpdateFailed;
      setEditError(message);
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function saveNewClient() {
    if (!newClientForm) {
      return;
    }

    if (!isClientNameValid(newClientForm)) {
      setCreateError(messages.clients.errorNameRequired);
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      const response = await fetch("/api/clients", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildClientPayload(newClientForm)),
      });

      if (!response.ok) {
        const message = await parseClientsApiError(response, messages.common.unexpectedApiError);
        throw new Error(message);
      }

      const created = (await response.json()) as Omit<ClientCatalogItem, "plans">;
      upsertClientCatalogItem({ ...created, plans: [] });
      cancelCreateRow();
    } catch (error) {
      const message = error instanceof Error ? error.message : messages.clients.errorCreateFailed;
      setCreateError(message);
    } finally {
      setIsCreating(false);
    }
  }

  async function deleteClient(clientId: string) {
    setDeleteError(null);
    setIsDeletingClientId(clientId);

    try {
      const response = await fetch(`/api/clients/${clientId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const message = await parseClientsApiError(response, messages.common.unexpectedApiError);
        throw new Error(message);
      }

      removeClientCatalogItem(clientId);
      setConfirmationState(null);
      setExpandedIds((previous) => previous.filter((id) => id !== clientId));

      if (editingId === clientId) {
        cancelEdit();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : messages.clients.errorDeleteClientFailed;
      setDeleteError(message);
    } finally {
      setIsDeletingClientId(null);
    }
  }

  async function deletePlan(clientId: string, planId: string) {
    setDeleteError(null);
    setIsDeletingPlanId(planId);

    try {
      const response = await fetch(`/api/plans/${planId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const message = await parseClientsApiError(response, messages.common.unexpectedApiError);
        throw new Error(message);
      }

      const currentClient = clients.find((client) => client.id === clientId);
      if (currentClient) {
        upsertClientCatalogItem({
          ...currentClient,
          plans: currentClient.plans.filter((plan) => plan.id !== planId),
        });
      }

      setConfirmationState(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : messages.clients.errorDeletePlanFailed;
      setDeleteError(message);
    } finally {
      setIsDeletingPlanId(null);
    }
  }

  const isConfirming =
    confirmationState?.type === "client"
      ? isDeletingClientId === confirmationState.clientId
      : confirmationState?.type === "plan"
        ? isDeletingPlanId === confirmationState.planId
        : false;

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="text-base font-semibold sm:text-lg">{messages.clients.sectionTitle}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadClients({ force: true })}
            disabled={isLoading}
          >
            {messages.common.refresh}
          </Button>
          <Button
            type="button"
            onClick={beginCreateRow}
            disabled={isCreating || isSavingEdit || editingId === NEW_CLIENT_ROW_ID}
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            {messages.clients.newClient}
          </Button>
        </div>
      </div>

      <div className="pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        {isLoading ? (
          <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">{messages.clients.loadingClients}</p>
        ) : null}

        {!isLoading && loadError ? (
          <div className="px-4 py-4 sm:px-5">
            <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              <p>{loadError}</p>
              <Button
                type="button"
                variant="secondary"
                className="mt-3"
                onClick={() => void loadClients({ force: true })}
              >
                {messages.common.retry}
              </Button>
            </div>
          </div>
        ) : null}

        {!isLoading && !loadError && !hasRows ? (
          <p className="mx-4 mt-4 rounded-md border border-dashed border-border px-3 py-5 text-sm text-muted-foreground sm:mx-5">
            {messages.clients.noClientsYet}
          </p>
        ) : null}

        {!isLoading && !loadError && hasRows ? (
          <div className="divide-y divide-border">
            {sortedClients.map((client) => {
              const isEditing = editingId === client.id;
              const isExpanded = isEditing || expandedIds.includes(client.id);

              return (
                <article key={client.id} className="px-4 py-2 sm:px-5">
                  <div className="flex items-start gap-2">
                    {!isEditing ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-11 min-w-0 flex-1 justify-start px-2 text-left text-base"
                        onClick={() => toggleExpanded(client.id)}
                      >
                        {isExpanded ? (
                          <ChevronDown className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate font-medium">{client.fullName}</span>
                      </Button>
                    ) : (
                      <div className="flex h-11 min-w-0 flex-1 items-center px-2 text-base font-medium">
                        <ChevronDown className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {interpolateMessage(messages.clients.editingClient, { name: client.fullName })}
                        </span>
                      </div>
                    )}

                    <Button
                      type="button"
                      variant={isEditing ? "default" : "outline"}
                      className="h-11 w-11 shrink-0 p-0"
                      onClick={() => {
                        if (isEditing) {
                          void saveEdit(client.id);
                          return;
                        }
                        beginEdit(client);
                      }}
                      disabled={isCreating || (isEditing && isSavingEdit)}
                    >
                      <span className="sr-only">
                        {isEditing ? messages.clients.srSaveClient : messages.clients.srEditClient}
                      </span>
                      {isEditing ? (
                        <Save className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      )}
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11 shrink-0 p-0"
                      onClick={() =>
                        setConfirmationState({
                          type: "client",
                          clientId: client.id,
                          clientName: client.fullName,
                        })
                      }
                      disabled={isDeletingClientId === client.id || isDeletingPlanId !== null}
                    >
                      <span className="sr-only">{messages.clients.srDeleteClient}</span>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>

                  {isExpanded ? (
                    <div className="space-y-3 px-2 pb-2 pt-3">
                      {isEditing ? (
                        <form
                          className="space-y-3"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void saveEdit(client.id);
                          }}
                        >
                          <label className="space-y-1">
                            <span className="text-sm font-medium">{messages.clients.fullNameRequiredLabel}</span>
                            <input
                              value={editForm.fullName}
                              onChange={(event) =>
                                setEditForm((previous) => ({
                                  ...previous,
                                  fullName: event.target.value,
                                }))
                              }
                              className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                              required
                            />
                          </label>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="space-y-1">
                              <span className="text-sm font-medium">{messages.clients.birthDateLabel}</span>
                              <input
                                type="date"
                                value={editForm.birthDate}
                                onChange={(event) =>
                                  setEditForm((previous) => ({
                                    ...previous,
                                    birthDate: event.target.value,
                                  }))
                                }
                                className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                              />
                            </label>

                            <label className="space-y-1">
                              <span className="text-sm font-medium">{messages.clients.trainingStartDateLabel}</span>
                              <input
                                type="date"
                                value={editForm.startDate}
                                onChange={(event) =>
                                  setEditForm((previous) => ({
                                    ...previous,
                                    startDate: event.target.value,
                                  }))
                                }
                                className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                              />
                            </label>
                          </div>

                          <label className="space-y-1">
                            <span className="text-sm font-medium">{messages.clients.additionalInfoLabel}</span>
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

                          {editError ? (
                            <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                              {editError}
                            </p>
                          ) : null}

                          <div>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={cancelEdit}
                              disabled={isSavingEdit}
                            >
                              {messages.clients.cancelEdit}
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <dl className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <dt className="font-medium text-foreground">{messages.clients.fullNameLabel}</dt>
                              <dd>{client.fullName}</dd>
                            </div>
                            <div>
                              <dt className="font-medium text-foreground">{messages.clients.birthDateLabel}</dt>
                              <dd>{formatClientDate(client.birthDate, messages.common.notAvailable)}</dd>
                            </div>
                            <div>
                              <dt className="font-medium text-foreground">{messages.clients.trainingStartDateLabel}</dt>
                              <dd>{formatClientDate(client.startDate, messages.common.notAvailable)}</dd>
                            </div>
                            <div className="sm:col-span-2">
                              <dt className="font-medium text-foreground">{messages.clients.additionalInfoLabel}</dt>
                              <dd>{client.additionalInfo?.trim() || messages.common.notAvailable}</dd>
                            </div>
                          </dl>

                          <div className="space-y-2">
                            <h4 className="text-sm font-medium text-foreground">{messages.clients.savedPlansTitle}</h4>
                            {client.plans.length === 0 ? (
                              <p className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                                {messages.clients.noPlansYet}
                              </p>
                            ) : (
                              <ul className="divide-y divide-border rounded-md border border-border">
                                {client.plans.map((plan) => (
                                  <li key={plan.id} className="flex items-center justify-between gap-2 px-3 py-2">
                                    <span className="truncate text-sm text-foreground">{plan.title}</span>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      className="h-11 w-11 shrink-0 p-0"
                                      onClick={() =>
                                        setConfirmationState({
                                          type: "plan",
                                          clientId: client.id,
                                          planId: plan.id,
                                          planTitle: plan.title,
                                        })
                                      }
                                      disabled={isDeletingPlanId === plan.id || isDeletingClientId !== null}
                                    >
                                      <span className="sr-only">{messages.clients.srDeletePlan}</span>
                                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    </Button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ) : null}
                </article>
              );
            })}

            {newClientForm ? (
              <article className="px-4 py-2 sm:px-5">
                <div className="flex items-start gap-2">
                  <div className="flex h-11 min-w-0 flex-1 items-center px-2 text-base font-medium">
                    <ChevronDown className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{messages.clients.newClientRowTitle}</span>
                  </div>

                  <Button
                    type="button"
                    variant="default"
                    className="h-11 w-11 shrink-0 p-0"
                    onClick={() => void saveNewClient()}
                    disabled={isCreating}
                  >
                    <span className="sr-only">{messages.clients.srSaveNewClient}</span>
                    <Save className="h-4 w-4" aria-hidden="true" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 shrink-0 p-0"
                    onClick={cancelCreateRow}
                    disabled={isCreating}
                  >
                    <span className="sr-only">{messages.clients.srCancelNewClient}</span>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>

                <form
                  className="space-y-3 px-2 pb-2 pt-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveNewClient();
                  }}
                >
                  <label className="space-y-1">
                    <span className="text-sm font-medium">{messages.clients.fullNameRequiredLabel}</span>
                    <input
                      ref={newClientInputRef}
                      value={newClientForm.fullName}
                      onChange={(event) =>
                        setNewClientForm((previous) => {
                          if (!previous) {
                            return previous;
                          }

                          return {
                            ...previous,
                            fullName: event.target.value,
                          };
                        })
                      }
                      className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                      placeholder={messages.clients.fullNamePlaceholder}
                      required
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="text-sm font-medium">{messages.clients.birthDateLabel}</span>
                      <input
                        type="date"
                        value={newClientForm.birthDate}
                        onChange={(event) =>
                          setNewClientForm((previous) => {
                            if (!previous) {
                              return previous;
                            }

                            return {
                              ...previous,
                              birthDate: event.target.value,
                            };
                          })
                        }
                        className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="text-sm font-medium">{messages.clients.trainingStartDateLabel}</span>
                      <input
                        type="date"
                        value={newClientForm.startDate}
                        onChange={(event) =>
                          setNewClientForm((previous) => {
                            if (!previous) {
                              return previous;
                            }

                            return {
                              ...previous,
                              startDate: event.target.value,
                            };
                          })
                        }
                        className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
                      />
                    </label>
                  </div>

                  <label className="space-y-1">
                    <span className="text-sm font-medium">{messages.clients.additionalInfoLabel}</span>
                    <textarea
                      value={newClientForm.additionalInfo}
                      onChange={(event) =>
                        setNewClientForm((previous) => {
                          if (!previous) {
                            return previous;
                          }

                          return {
                            ...previous,
                            additionalInfo: event.target.value,
                          };
                        })
                      }
                      className="min-h-24 w-full rounded-md border border-border bg-background px-3 py-2 text-base"
                      placeholder={messages.clients.additionalInfoPlaceholder}
                    />
                  </label>

                  {createError ? (
                    <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                      {createError}
                    </p>
                  ) : null}
                </form>
              </article>
            ) : null}
          </div>
        ) : null}

        {deleteError ? (
          <p className="mx-4 mt-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 sm:mx-5">
            {deleteError}
          </p>
        ) : null}
      </div>

      <ConfirmationModal
        isOpen={Boolean(confirmationState)}
        title={
          confirmationState?.type === "plan"
            ? messages.clients.modalDeletePlanTitle
            : messages.clients.modalDeleteClientTitle
        }
        description={
          confirmationState?.type === "plan"
            ? interpolateMessage(messages.clients.modalDeletePlanDescription, {
                planTitle: confirmationState.planTitle,
              })
            : confirmationState
              ? interpolateMessage(messages.clients.modalDeleteClientDescription, {
                  clientName: confirmationState.clientName,
                })
              : ""
        }
        confirmLabel={
          confirmationState?.type === "plan"
            ? messages.clients.modalDeletePlanConfirm
            : messages.clients.modalDeleteClientConfirm
        }
        isConfirming={isConfirming}
        onClose={() => setConfirmationState(null)}
        onConfirm={() => {
          if (!confirmationState) {
            return;
          }

          if (confirmationState.type === "client") {
            void deleteClient(confirmationState.clientId);
            return;
          }

          void deletePlan(confirmationState.clientId, confirmationState.planId);
        }}
      />
    </section>
  );
}
