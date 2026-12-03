"use client";
import { useMutation, useQueries, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { relationships } from "@/lib/data/relationships";
import { safety } from "@/lib/data/safety";
import type { ReportTarget } from "@/lib/data/types";
import { isCurrentAccount } from "@/shared/query/account";
import { keys } from "@/shared/query/keys";
import { useAccountId } from "../auth/queries";

// Screens reach follows, requests, close friends, blocks and reports only
// through lib/data. Every change can alter what the current profile may see,
// so the affected account queries are refreshed together.

const relationshipKeys = {
  relationship: (accountId: string | null, profileId: string) =>
    [...keys.account(accountId), "relationship", profileId] as const,
  requests: (accountId: string | null, direction: "received" | "sent") =>
    [...keys.account(accountId), "follow-requests", direction] as const,
  closeFriends: (accountId: string | null) => [...keys.account(accountId), "close-friends"] as const,
  blocked: (accountId: string | null) => [...keys.account(accountId), "blocked"] as const,
};

// Queries whose contents depend on who follows or blocks whom.
const AFFECTED = new Set([
  "me-profile", "person", "relationship", "connections", "notifications", "follow-requests",
  "close-friends", "blocked", "review-feed", "posts", "following-records", "savers", "explore",
  "profile-search", "suggested-profiles", "profile-cards", "profile-record",
]);

/**
 * Refresh what a relationship change can affect. The changed profile's places
 * and records are dropped outright: access to a private profile may be gone.
 */
export async function refreshRelationships(client: QueryClient, accountId: string | null, profileId?: string) {
  if (!isCurrentAccount(client, accountId)) return;
  await Promise.all([
    profileId && client.resetQueries({ queryKey: keys.profileCards(accountId, profileId) }),
    profileId && client.resetQueries({ queryKey: keys.profileRecords(accountId, profileId) }),
  ]);
  await client.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] === "account" && queryKey[1] === accountId && AFFECTED.has(String(queryKey[2])),
  });
}

function useRelationshipMutation<T extends { profileId?: string }>(run: (input: T) => Promise<unknown>) {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: (_data, _error, input) => refreshRelationships(client, accountId, input.profileId),
  });
}

/** The current profile's relationship to another profile. */
export function useRelationship(profileId: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: relationshipKeys.relationship(accountId, profileId),
    queryFn: () => relationships.get(profileId),
    enabled: !!accountId && !!profileId,
  });
}

/** Relationships to several profiles (e.g. follow suggestions), keyed by id. */
export function useRelationships(profileIds: string[]) {
  const accountId = useAccountId();
  const queries = useQueries({
    queries: profileIds.map((profileId) => ({
      queryKey: relationshipKeys.relationship(accountId, profileId),
      queryFn: () => relationships.get(profileId),
      enabled: !!accountId,
    })),
  });
  return {
    byId: Object.fromEntries(profileIds.flatMap((id, index) => queries[index]?.data ? [[id, queries[index].data!]] : [])),
    loaded: queries.every((query) => query.isSuccess),
    error: queries.find((query) => query.error)?.error ?? null,
  };
}

export function useFollow() {
  return useRelationshipMutation(({ profileId, follow }: { profileId: string; follow: boolean }) =>
    follow ? relationships.follow(profileId) : relationships.unfollow(profileId));
}

export function useFollowRequests(direction: "received" | "sent", enabled = true) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: relationshipKeys.requests(accountId, direction),
    queryFn: () => relationships.requests(direction),
    enabled: !!accountId && enabled,
  });
}

export function useDecideFollowRequest() {
  return useRelationshipMutation(({ requestId, decision }: {
    requestId: string;
    decision: "approve" | "reject" | "cancel";
    profileId?: string;
  }) => relationships.decideRequest(requestId, decision));
}

export function useCloseFriends(enabled = true) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: relationshipKeys.closeFriends(accountId),
    queryFn: relationships.closeFriends,
    enabled: !!accountId && enabled,
  });
}

export function useSetCloseFriend() {
  return useRelationshipMutation(({ profileId, closeFriend }: { profileId: string; closeFriend: boolean }) =>
    relationships.setCloseFriend(profileId, closeFriend));
}

export function useBlockedProfiles(enabled = true) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: relationshipKeys.blocked(accountId),
    queryFn: relationships.blocked,
    enabled: !!accountId && enabled,
  });
}

export function useSetBlocked() {
  return useRelationshipMutation(({ profileId, blocked }: { profileId: string; blocked: boolean }) =>
    blocked ? relationships.block(profileId) : relationships.unblock(profileId));
}

/** The target's content version when the report form opens (never cached). */
export function useReportSnapshot(target: ReportTarget) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "report-snapshot", target],
    queryFn: () => safety.snapshot(target),
    enabled: !!accountId,
    gcTime: 0,
    staleTime: 0,
  });
}

export function useReport() {
  return useMutation({ mutationFn: safety.report });
}

/** Reload reportable content (feed, posts, profiles) so the latest version shows. */
export function useRefreshReportableContent() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return () => client.invalidateQueries({
    predicate: ({ queryKey }) => queryKey[0] === "account" && queryKey[1] === accountId &&
      ["review-feed", "posts", "person", "profile-cards", "profile-record", "following-records"].includes(String(queryKey[2])),
  });
}
