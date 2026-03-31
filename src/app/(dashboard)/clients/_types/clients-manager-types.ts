import type { ClientCatalogItem } from "@/lib/catalog-store";

export type ClientsApiError = {
  error?: string;
};

export type ClientForm = {
  fullName: string;
  birthDate: string;
  startDate: string;
  additionalInfo: string;
};

export type ClientsConfirmationState =
  | {
      type: "client";
      clientId: string;
      clientName: string;
    }
  | {
      type: "plan";
      clientId: string;
      planId: string;
      planTitle: string;
    }
  | null;

export type ClientEditableFields = Pick<
  ClientCatalogItem,
  "fullName" | "birthDate" | "startDate" | "additionalInfo"
>;
