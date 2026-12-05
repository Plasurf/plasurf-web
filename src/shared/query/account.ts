import type { QueryClient } from "@tanstack/react-query";
import type { Session } from "../../lib/data/types";
import { keys } from "./keys";

/**
 * The cache scope of a session: one per acting profile (policy: 여러 프로필
 * 사용), so switching profiles never shows another profile's data. Queries
 * call it the "account id".
 */
export function sessionScope(session: Session | undefined): string | null {
  return session?.state === "authenticated" ? `${session.accountId}/${session.profileId}` : null;
}

export function isCurrentAccount(
  client: QueryClient,
  accountId: string | null,
) {
  return sessionScope(client.getQueryData<Session>(keys.session)) === accountId;
}
