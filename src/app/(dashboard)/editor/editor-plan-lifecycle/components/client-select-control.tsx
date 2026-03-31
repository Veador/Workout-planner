import { ChevronDown, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { type LocaleMessages } from "@/lib/locale";
import type { ClientCatalogItem } from "@/lib/catalog-store";

type ClientSelectControlProps = {
  editorMessages: LocaleMessages["editor"];
  selectedClientId: string | null;
  clientQuery: string;
  isClientMenuOpen: boolean;
  isClientCatalogLoading: boolean;
  filteredClientOptions: ClientCatalogItem[];
  onSetClientMenuOpen: (isOpen: boolean) => void;
  onClientQueryChange: (value: string) => void;
  onClientInputBlur: () => void;
  onClearSelectedClient: () => void;
  onSelectClient: (client: ClientCatalogItem) => void;
};

export function ClientSelectControl({
  editorMessages,
  selectedClientId,
  clientQuery,
  isClientMenuOpen,
  isClientCatalogLoading,
  filteredClientOptions,
  onSetClientMenuOpen,
  onClientQueryChange,
  onClientInputBlur,
  onClearSelectedClient,
  onSelectClient,
}: ClientSelectControlProps) {
  return (
    <label className="min-w-[260px] flex-1 space-y-1">
      <span className="text-sm font-medium">{editorMessages.clientLabel}</span>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          value={clientQuery}
          onChange={(event) => onClientQueryChange(event.target.value)}
          onFocus={() => onSetClientMenuOpen(true)}
          onBlur={onClientInputBlur}
          className="min-h-12 w-full rounded-md border border-border bg-background pl-10 pr-12 text-base"
          placeholder={
            isClientCatalogLoading
              ? editorMessages.clientPlaceholderLoading
              : editorMessages.clientPlaceholderSearch
          }
          disabled={isClientCatalogLoading}
        />

        {selectedClientId ? (
          <Button
            type="button"
            variant="ghost"
            className="absolute right-1 top-1/2 h-10 w-10 -translate-y-1/2 p-0"
            onClick={onClearSelectedClient}
          >
            <span className="sr-only">{editorMessages.clientClearSr}</span>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
        )}

        {isClientMenuOpen ? (
          <ul className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-card shadow-md">
            {filteredClientOptions.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted-foreground">{editorMessages.noMatchingClients}</li>
            ) : (
              filteredClientOptions.map((client) => {
                const isActive = client.id === selectedClientId;

                return (
                  <li key={client.id}>
                    <button
                      type="button"
                      className="flex h-11 w-full items-center px-3 text-left text-base hover:bg-muted"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        onSelectClient(client);
                      }}
                    >
                      <span className={isActive ? "font-medium" : ""}>{client.fullName}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        ) : null}
      </div>
    </label>
  );
}
