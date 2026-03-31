"use client";

import { useCallback, useEffect } from "react";

import { useCatalogStore } from "@/lib/catalog-store";

export function useClientsCatalog() {
  const clients = useCatalogStore((state) => state.clientCatalog);
  const isLoading = useCatalogStore((state) => state.isClientCatalogLoading);
  const loadError = useCatalogStore((state) => state.clientCatalogError);
  const loadClientCatalog = useCatalogStore((state) => state.loadClientCatalog);
  const upsertClientCatalogItem = useCatalogStore((state) => state.upsertClientCatalogItem);
  const removeClientCatalogItem = useCatalogStore((state) => state.removeClientCatalogItem);

  const loadClients = useCallback(
    async (options?: { force?: boolean }) => {
      await loadClientCatalog(options);
    },
    [loadClientCatalog],
  );

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  return {
    clients,
    isLoading,
    loadError,
    loadClients,
    upsertClientCatalogItem,
    removeClientCatalogItem,
  };
}
