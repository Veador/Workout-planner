import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { EditorPlanDocument } from "@/lib/editor-model";
import type { ClientCatalogItem } from "@/lib/catalog-store";

import { parseApiError, sortClientsForSearch, sortPlansNewestFirst } from "../helpers";
import type { PendingLeaveAction, PlanSummary } from "../types";

type UseEditorPlanSelectionParams = {
  clients: ClientCatalogItem[];
  selectedClientId: string | null;
  selectedPlanId: string | null;
  setSelectedClientId: (clientId: string | null) => void;
  setSelectedPlanId: (planId: string | null) => void;
  clearLoadedPlan: () => void;
  loadPlan: (
    planId: string,
    options?: {
      expectedClientId?: string;
    },
  ) => Promise<EditorPlanDocument | null>;
  runGuardedAction: (action: PendingLeaveAction) => void;
  setCreateError: (error: string | null) => void;
  setPlanError: (error: string | null) => void;
  setSaveError: (error: string | null) => void;
  setExportError: (error: string | null) => void;
  unexpectedApiErrorMessage: string;
  errorLoadPlansFailedMessage: string;
  errorSelectClientBeforeOpenMessage: string;
};

type UseEditorPlanSelectionResult = {
  selectedClient: ClientCatalogItem | null;
  sortedPlans: PlanSummary[];
  filteredClientOptions: ClientCatalogItem[];
  filteredPlanOptions: PlanSummary[];
  clientQuery: string;
  planQuery: string;
  isClientMenuOpen: boolean;
  isPlanMenuOpen: boolean;
  isPlansLoading: boolean;
  plansError: string | null;
  setIsClientMenuOpen: (isOpen: boolean) => void;
  setIsPlanMenuOpen: (isOpen: boolean) => void;
  handleClientQueryChange: (value: string) => void;
  handlePlanQueryChange: (value: string) => void;
  handleClientInputBlur: () => void;
  handlePlanInputBlur: () => void;
  clearSelectedClient: () => void;
  clearSelectedPlan: () => void;
  selectClient: (client: ClientCatalogItem) => void;
  selectPlan: (plan: PlanSummary) => void;
  upsertPlanSummary: (plan: PlanSummary) => void;
};

export function useEditorPlanSelection({
  clients,
  selectedClientId,
  selectedPlanId,
  setSelectedClientId,
  setSelectedPlanId,
  clearLoadedPlan,
  loadPlan,
  runGuardedAction,
  setCreateError,
  setPlanError,
  setSaveError,
  setExportError,
  unexpectedApiErrorMessage,
  errorLoadPlansFailedMessage,
  errorSelectClientBeforeOpenMessage,
}: UseEditorPlanSelectionParams): UseEditorPlanSelectionResult {
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [isPlansLoading, setIsPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState<string | null>(null);

  const [clientQuery, setClientQuery] = useState("");
  const [isClientMenuOpen, setIsClientMenuOpen] = useState(false);
  const closeClientMenuTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [planQuery, setPlanQuery] = useState("");
  const [isPlanMenuOpen, setIsPlanMenuOpen] = useState(false);
  const closePlanMenuTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedClient = useMemo(
    () => clients.find((client) => client.id === selectedClientId) ?? null,
    [clients, selectedClientId],
  );

  const sortedClientOptions = useMemo(() => sortClientsForSearch(clients), [clients]);

  const filteredClientOptions = useMemo(() => {
    const normalized = clientQuery.trim().toLowerCase();
    if (!normalized) {
      return sortedClientOptions;
    }

    return sortedClientOptions.filter((client) => client.fullName.toLowerCase().includes(normalized));
  }, [clientQuery, sortedClientOptions]);

  const sortedPlans = useMemo(() => sortPlansNewestFirst(plans), [plans]);
  const selectedPlan = useMemo(
    () => sortedPlans.find((plan) => plan.id === selectedPlanId) ?? null,
    [selectedPlanId, sortedPlans],
  );
  const filteredPlanOptions = useMemo(() => {
    const normalized = planQuery.trim().toLowerCase();
    if (!normalized) {
      return sortedPlans;
    }

    return sortedPlans.filter((plan) => plan.title.toLowerCase().includes(normalized));
  }, [planQuery, sortedPlans]);

  useEffect(() => {
    return () => {
      if (closeClientMenuTimeoutRef.current) {
        clearTimeout(closeClientMenuTimeoutRef.current);
      }
      if (closePlanMenuTimeoutRef.current) {
        clearTimeout(closePlanMenuTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (selectedClient) {
      setClientQuery(selectedClient.fullName);
      return;
    }

    if (!selectedClientId) {
      setClientQuery("");
    }
  }, [selectedClient, selectedClientId]);

  useEffect(() => {
    if (selectedPlan) {
      setPlanQuery(selectedPlan.title);
      return;
    }

    if (!selectedPlanId) {
      setPlanQuery("");
    }
  }, [selectedPlan, selectedPlanId]);

  useEffect(() => {
    if (selectedClientId && !selectedClient) {
      setSelectedClientId(null);
      setSelectedPlanId(null);
      setPlans([]);
      setPlansError(null);
      clearLoadedPlan();
      setClientQuery("");
      setPlanQuery("");
      setIsPlanMenuOpen(false);
    }
  }, [clearLoadedPlan, selectedClient, selectedClientId, setSelectedClientId, setSelectedPlanId]);

  const loadPlans = useCallback(async (clientId: string) => {
    setIsPlansLoading(true);
    setPlansError(null);

    try {
      const response = await fetch(`/api/plans?clientId=${encodeURIComponent(clientId)}`, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        const message = await parseApiError(response, unexpectedApiErrorMessage);
        throw new Error(message);
      }

      const data = (await response.json()) as PlanSummary[];
      setPlans(sortPlansNewestFirst(data));
    } catch (error) {
      const message = error instanceof Error ? error.message : errorLoadPlansFailedMessage;
      setPlansError(message);
      setPlans([]);
    } finally {
      setIsPlansLoading(false);
    }
  }, [errorLoadPlansFailedMessage, unexpectedApiErrorMessage]);

  useEffect(() => {
    if (!selectedClientId) {
      setPlans([]);
      setPlansError(null);
      setSelectedPlanId(null);
      clearLoadedPlan();
      setPlanQuery("");
      setIsPlanMenuOpen(false);
      setPlanError(null);
      setSaveError(null);
      setExportError(null);
      return;
    }

    setSelectedPlanId(null);
    clearLoadedPlan();
    setPlanError(null);
    setSaveError(null);
    setExportError(null);
    void loadPlans(selectedClientId);
  }, [
    clearLoadedPlan,
    loadPlans,
    selectedClientId,
    setExportError,
    setPlanError,
    setSaveError,
    setSelectedPlanId,
  ]);

  useEffect(() => {
    if (!selectedPlanId) {
      return;
    }

    const exists = sortedPlans.some((plan) => plan.id === selectedPlanId);
    if (!exists) {
      setSelectedPlanId(null);
      clearLoadedPlan();
    }
  }, [clearLoadedPlan, selectedPlanId, setSelectedPlanId, sortedPlans]);

  const openPlanBySelection = useCallback(async (planId: string) => {
    if (!selectedClientId) {
      setPlanError(errorSelectClientBeforeOpenMessage);
      return;
    }

    if (!planId) {
      setSelectedPlanId(null);
      clearLoadedPlan();
      setPlanError(null);
      setSaveError(null);
      setExportError(null);
      return;
    }

    setPlanError(null);
    setSaveError(null);
    setExportError(null);
    setSelectedPlanId(planId);

    const opened = await loadPlan(planId, { expectedClientId: selectedClientId });
    if (!opened) {
      setSelectedPlanId(null);
      return;
    }

    setSelectedPlanId(opened.id);
  }, [
    clearLoadedPlan,
    errorSelectClientBeforeOpenMessage,
    loadPlan,
    selectedClientId,
    setExportError,
    setPlanError,
    setSaveError,
    setSelectedPlanId,
  ]);

  function handleClientQueryChange(value: string) {
    setClientQuery(value);
    setIsClientMenuOpen(true);
  }

  function handlePlanQueryChange(value: string) {
    setPlanQuery(value);
    setIsPlanMenuOpen(true);
  }

  const handleClientInputBlur = useCallback(() => {
    closeClientMenuTimeoutRef.current = setTimeout(() => {
      setIsClientMenuOpen(false);
    }, 120);
  }, []);

  const handlePlanInputBlur = useCallback(() => {
    closePlanMenuTimeoutRef.current = setTimeout(() => {
      setIsPlanMenuOpen(false);
    }, 120);
  }, []);

  function clearSelectedClient() {
    const performClear = () => {
      setClientQuery("");
      setIsClientMenuOpen(false);
      setSelectedClientId(null);
      setSelectedPlanId(null);
      clearLoadedPlan();
      setPlans([]);
      setPlansError(null);
      setPlanQuery("");
      setIsPlanMenuOpen(false);
      setCreateError(null);
      setPlanError(null);
      setSaveError(null);
      setExportError(null);
    };

    runGuardedAction({
      run: performClear,
    });
  }

  function selectClient(client: ClientCatalogItem) {
    if (closeClientMenuTimeoutRef.current) {
      clearTimeout(closeClientMenuTimeoutRef.current);
      closeClientMenuTimeoutRef.current = null;
    }

    if (client.id === selectedClientId) {
      setClientQuery(client.fullName);
      setIsClientMenuOpen(false);
      return;
    }

    runGuardedAction({
      run: () => {
        setClientQuery(client.fullName);
        setIsClientMenuOpen(false);
        setCreateError(null);
        setPlanError(null);
        setSaveError(null);
        setSelectedClientId(client.id);
      },
    });
  }

  function clearSelectedPlan() {
    runGuardedAction({
      run: async () => {
        setPlanQuery("");
        setIsPlanMenuOpen(false);
        await openPlanBySelection("");
      },
    });
  }

  function selectPlan(plan: PlanSummary) {
    if (closePlanMenuTimeoutRef.current) {
      clearTimeout(closePlanMenuTimeoutRef.current);
      closePlanMenuTimeoutRef.current = null;
    }

    if (plan.id === selectedPlanId) {
      setPlanQuery(plan.title);
      setIsPlanMenuOpen(false);
      return;
    }

    runGuardedAction({
      run: async () => {
        setPlanQuery(plan.title);
        setIsPlanMenuOpen(false);
        await openPlanBySelection(plan.id);
      },
    });
  }

  const upsertPlanSummary = useCallback((plan: PlanSummary) => {
    setPlans((previous) =>
      sortPlansNewestFirst([plan, ...previous.filter((currentPlan) => currentPlan.id !== plan.id)]),
    );
  }, []);

  return {
    selectedClient,
    sortedPlans,
    filteredClientOptions,
    filteredPlanOptions,
    clientQuery,
    planQuery,
    isClientMenuOpen,
    isPlanMenuOpen,
    isPlansLoading,
    plansError,
    setIsClientMenuOpen,
    setIsPlanMenuOpen,
    handleClientQueryChange,
    handlePlanQueryChange,
    handleClientInputBlur,
    handlePlanInputBlur,
    clearSelectedClient,
    clearSelectedPlan,
    selectClient,
    selectPlan,
    upsertPlanSummary,
  };
}
