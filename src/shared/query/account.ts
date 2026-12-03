import type { QueryClient } from "@tanstack/react-query";
import type { Session } from "../../lib/data/types";
import { keys } from "./keys";

export function isCurrentAccount(
  client: QueryClient,
  accountId: string | null,
) {
  const session = client.getQueryData<Session>(keys.session);
  return session?.state === "authenticated" && session.accountId === accountId;
}
