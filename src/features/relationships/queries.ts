"use client";
import { useMutation, useQueries, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { relationships } from "@/lib/data/relationships";
import { safety } from "@/lib/data/safety";
import type { ReportTarget } from "@/lib/data/types";
import { isCurrentAccount } from "@/shared/query/account";
import { AFFECTED_BY, keys, refreshScopes } from "@/shared/query/keys";
import { useAccountId } from "../auth/queries";

// Screens reach follows, requests, close friends, blocks and reports only
// through lib/data. Every change can alter what the current profile may see,
// so the affected account queries are refreshed together.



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
  await refreshScopes(client, accountId, AFFECTED_BY.relationship);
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
    queryKey: keys.relationship(accountId, profileId),
    queryFn: () => relationships.get(profileId),
    enabled: !!accountId && !!profileId,
  });
}

/** Relationships to several profiles (e.g. follow suggestions), keyed by id. */
export function useRelationships(profileIds: string[]) {
  const accountId = useAccountId();
  const queries = useQueries({
    queries: profileIds.map((profileId) => ({
      queryKey: keys.relationship(accountId, profileId),
      queryFn: () => relationships.get(profileId),
      enabled: !!accountId,
    })),
  });
  return {
    byId: Object.fromEntries(profileIds.flatMap((id, index) => queries[index]?.data ? [[id, queries[index].data!]] : [])),
    loaded: queries.every((query) => query.isSuccess),
    /** Every query has answered, some perhaps with an error. */
    settled: queries.every((query) => !query.isPending),
    error: queries.find((query) => query.error)?.error ?? null,
    /** Ask again the ones that failed. */
    retry: () => queries.forEach((query) => query.error && void query.refetch()),
  };
}

export function useFollow() {
  return useRelationshipMutation(({ profileId, follow }: { profileId: string; follow: boolean }) =>
    follow ? relationships.follow(profileId) : relationships.unfollow(profileId));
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
    queryKey: keys.closeFriends(accountId),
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
    queryKey: keys.blocked(accountId),
    queryFn: relationships.blocked,
    enabled: !!accountId && enabled,
  });
}

export function useSetBlocked() {
  return useRelationshipMutation(({ profileId, blocked }: { profileId: string; blocked: boolean }) =>
    blocked ? relationships.block(profileId) : relationships.unblock(profileId));
}

/**
 * The target's content version when the report form opens (never cached),
 * for content shown without one (profiles). Reviews and posts report the
 * version they were shown with.
 */
export function useReportSnapshot(target: ReportTarget, enabled = true) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.reportSnapshot(accountId, target),
    queryFn: () => safety.snapshot(target),
    enabled: !!accountId && enabled,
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
  return () => refreshScopes(client, accountId, AFFECTED_BY.reportableContent);
}
