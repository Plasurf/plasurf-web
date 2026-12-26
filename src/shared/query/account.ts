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

/**
 * `placeholderData` that keeps the previous result while a new key loads,
 * but only within the same cache scope: after a profile switch or sign-out
 * the previous profile's results are not shown even for a moment (policy:
 * 지도 재조회와 선택 핀). Keys start with ["account", scope] (keys.ts).
 */
export function keepPreviousInScope(accountId: string | null) {
  return <T>(previous: T | undefined, previousQuery?: { queryKey: readonly unknown[] }) =>
    previousQuery?.queryKey[0] === "account" && previousQuery.queryKey[1] === accountId ? previous : undefined;
}
