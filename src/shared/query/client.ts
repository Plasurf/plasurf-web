import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../../lib/api/types";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (attempt, error) =>
          !(error instanceof ApiError && error.status < 500) && attempt < 1,
      },
      mutations: { retry: false },
    },
  });
}
