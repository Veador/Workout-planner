import type { ClientCatalogItem, ClientPlanSummaryItem } from "@/lib/catalog-store";

import type { ClientForm, ClientsApiError } from "../_types/clients-manager-types";

export const EMPTY_CLIENT_FORM: ClientForm = {
  fullName: "",
  birthDate: "",
  startDate: "",
  additionalInfo: "",
};

export const NEW_CLIENT_ROW_ID = "__new_client_row__";

export function toClientForm(client: ClientCatalogItem): ClientForm {
  return {
    fullName: client.fullName,
    birthDate: client.birthDate ?? "",
    startDate: client.startDate ?? "",
    additionalInfo: client.additionalInfo ?? "",
  };
}

export function buildClientPayload(form: ClientForm) {
  return {
    fullName: form.fullName.trim(),
    birthDate: form.birthDate.trim() || null,
    startDate: form.startDate.trim() || null,
    additionalInfo: form.additionalInfo.trim() || null,
  };
}

export function sortPlansNewestFirst(plans: ClientPlanSummaryItem[]): ClientPlanSummaryItem[] {
  return [...plans].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function sortClientsNewestFirst(clients: ClientCatalogItem[]): ClientCatalogItem[] {
  return [...clients].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function formatClientDate(value: string | null, fallback: string): string {
  return value ?? fallback;
}

export async function parseClientsApiError(
  response: Response,
  fallbackMessage: string,
): Promise<string> {
  try {
    const data = (await response.json()) as ClientsApiError;
    return data.error ?? fallbackMessage;
  } catch {
    return fallbackMessage;
  }
}

export function isClientNameValid(form: ClientForm): boolean {
  return Boolean(form.fullName.trim());
}
