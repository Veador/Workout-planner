import { create } from "zustand";

export type ExerciseCatalogItem = {
  id: string;
  name: string;
  defaultSingleSet: number;
  defaultReps: string;
  restTimeSeconds: number;
  videoUrl: string | null;
  isWarmupDefault: boolean;
  additionalInfo: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ClientPlanSummaryItem = {
  id: string;
  title: string;
  createdAt: string;
};

export type ClientCatalogItem = {
  id: string;
  fullName: string;
  birthDate: string | null;
  startDate: string | null;
  additionalInfo: string | null;
  createdAt: string;
  updatedAt: string;
  plans: ClientPlanSummaryItem[];
};

type ApiError = {
  error?: string;
};

type CatalogStoreState = {
  selectedClientId: string | null;
  selectedPlanId: string | null;
  clientCatalog: ClientCatalogItem[];
  isClientCatalogLoading: boolean;
  clientCatalogError: string | null;
  hasLoadedClientCatalog: boolean;
  exerciseCatalog: ExerciseCatalogItem[];
  isExerciseCatalogLoading: boolean;
  exerciseCatalogError: string | null;
  hasLoadedExerciseCatalog: boolean;
  setSelectedClientId: (clientId: string | null) => void;
  setSelectedPlanId: (planId: string | null) => void;
  loadClientCatalog: (options?: { force?: boolean }) => Promise<void>;
  upsertClientCatalogItem: (item: ClientCatalogItem) => void;
  removeClientCatalogItem: (id: string) => void;
  loadExerciseCatalog: (options?: { force?: boolean }) => Promise<void>;
  upsertExerciseCatalogItem: (item: ExerciseCatalogItem) => void;
  removeExerciseCatalogItem: (id: string) => void;
  reset: () => void;
};

let exerciseCatalogRequest: Promise<void> | null = null;
let clientCatalogRequest: Promise<void> | null = null;

async function parseApiError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as ApiError;
    return data.error ?? "Unexpected API error.";
  } catch {
    return "Unexpected API error.";
  }
}

export const useCatalogStore = create<CatalogStoreState>((set, get) => ({
  selectedClientId: null,
  selectedPlanId: null,
  clientCatalog: [],
  isClientCatalogLoading: false,
  clientCatalogError: null,
  hasLoadedClientCatalog: false,
  exerciseCatalog: [],
  isExerciseCatalogLoading: false,
  exerciseCatalogError: null,
  hasLoadedExerciseCatalog: false,
  setSelectedClientId: (clientId) => set({ selectedClientId: clientId }),
  setSelectedPlanId: (planId) => set({ selectedPlanId: planId }),
  loadClientCatalog: async (options) => {
    const force = Boolean(options?.force);

    if (!force) {
      const { hasLoadedClientCatalog } = get();
      if (hasLoadedClientCatalog) {
        return;
      }
    }

    if (clientCatalogRequest) {
      return clientCatalogRequest;
    }

    set({
      isClientCatalogLoading: true,
      clientCatalogError: null,
    });

    clientCatalogRequest = (async () => {
      try {
        const response = await fetch("/api/clients", {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          const message = await parseApiError(response);
          throw new Error(message);
        }

        const data = (await response.json()) as ClientCatalogItem[];

        set({
          clientCatalog: data,
          hasLoadedClientCatalog: true,
          clientCatalogError: null,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to load clients.";
        set({
          clientCatalogError: message,
          hasLoadedClientCatalog: false,
        });
      } finally {
        set({ isClientCatalogLoading: false });
        clientCatalogRequest = null;
      }
    })();

    return clientCatalogRequest;
  },
  upsertClientCatalogItem: (item) =>
    set((state) => {
      const existingIndex = state.clientCatalog.findIndex((client) => client.id === item.id);

      if (existingIndex === -1) {
        return { clientCatalog: [item, ...state.clientCatalog] };
      }

      const next = [...state.clientCatalog];
      next[existingIndex] = item;

      return { clientCatalog: next };
    }),
  removeClientCatalogItem: (id) =>
    set((state) => ({
      clientCatalog: state.clientCatalog.filter((client) => client.id !== id),
    })),
  loadExerciseCatalog: async (options) => {
    const force = Boolean(options?.force);

    if (!force) {
      const { hasLoadedExerciseCatalog } = get();
      if (hasLoadedExerciseCatalog) {
        return;
      }
    }

    if (exerciseCatalogRequest) {
      return exerciseCatalogRequest;
    }

    set({
      isExerciseCatalogLoading: true,
      exerciseCatalogError: null,
    });

    exerciseCatalogRequest = (async () => {
      try {
        const response = await fetch("/api/exercises", {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          const message = await parseApiError(response);
          throw new Error(message);
        }

        const data = (await response.json()) as ExerciseCatalogItem[];

        set({
          exerciseCatalog: data,
          hasLoadedExerciseCatalog: true,
          exerciseCatalogError: null,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to load exercises.";
        set({
          exerciseCatalogError: message,
          hasLoadedExerciseCatalog: false,
        });
      } finally {
        set({ isExerciseCatalogLoading: false });
        exerciseCatalogRequest = null;
      }
    })();

    return exerciseCatalogRequest;
  },
  upsertExerciseCatalogItem: (item) =>
    set((state) => {
      const existingIndex = state.exerciseCatalog.findIndex((exercise) => exercise.id === item.id);

      if (existingIndex === -1) {
        return { exerciseCatalog: [item, ...state.exerciseCatalog] };
      }

      const next = [...state.exerciseCatalog];
      next[existingIndex] = item;

      return { exerciseCatalog: next };
    }),
  removeExerciseCatalogItem: (id) =>
    set((state) => ({
      exerciseCatalog: state.exerciseCatalog.filter((exercise) => exercise.id !== id),
    })),
  reset: () =>
    set({
      selectedClientId: null,
      selectedPlanId: null,
    }),
}));
