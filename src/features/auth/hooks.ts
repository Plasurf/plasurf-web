"use client";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "./queries";
import { synchronizeSession } from "./session";
import { keys } from "@/shared/query/keys";
import { sessionScope } from "@/shared/query/account";
import { useUIStore } from "@/shared/ui/provider";

export function useAuthState() {
  const query = useSession();
  return {
    ready: !!query.data,
    session: query.data ?? { state: "anonymous" as const },
    error: !query.data ? query.error : null,
  };
}

export function useRefreshSession() {
  const client = useQueryClient();
  const reset = useUIStore((state) => state.reset);
  return useCallback(async () => {
    const current = await synchronizeSession(client);
    reset();
    if (current.state === "authenticated") {
      await client.invalidateQueries({ queryKey: keys.account(sessionScope(current)) });
    }
    return current;
  }, [client, reset]);
}
