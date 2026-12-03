import { QueryClient } from "@tanstack/react-query";
import { DataError } from "@/lib/data/errors";
import { ApiError } from "../../lib/api/types";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Retry once, only when the failure might pass (server or store unavailable).
        retry: (attempt, error) =>
          !(error instanceof ApiError && error.status < 500) &&
          !(error instanceof DataError && error.kind !== "unavailable") &&
          attempt < 1,
      },
      mutations: { retry: false },
    },
  });
}
