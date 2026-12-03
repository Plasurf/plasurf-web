"use client";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { readAllPages } from "@/lib/api/pagination";
import type { Schema } from "@/lib/api/types";
import { isCurrentAccount } from "@/shared/query/account";
import { keys } from "@/shared/query/keys";
import { useAccountId } from "../auth/queries";

// Follow requests, close friends, blocks and reports. Every change here can
// alter what the current profile may see, so the affected account queries are
// refreshed together.

const relationshipKeys = {
  requests: (accountId: string | null, direction: "received" | "sent") =>
    [...keys.account(accountId), "follow-requests", direction] as const,
  closeFriends: (accountId: string | null) => [...keys.account(accountId), "close-friends"] as const,
  blocks: (accountId: string | null) => [...keys.account(accountId), "blocks"] as const,
};

// Queries whose contents depend on who follows or blocks whom.
const AFFECTED = new Set([
  "me-profile", "person", "profile-cards", "profile-record", "connections", "notifications",
  "follow-requests", "close-friends", "blocks", "review-feed", "posts", "following-records",
  "savers", "explore", "profile-search", "suggested-profiles",
]);

export async function refreshRelationships(client: QueryClient, accountId: string | null) {
  if (!isCurrentAccount(client, accountId)) return;
  await client.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] === "account" && queryKey[1] === accountId && AFFECTED.has(String(queryKey[2])),
  });
}

function useRelationshipMutation<T>(run: (input: T) => Promise<unknown>) {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => refreshRelationships(client, accountId),
  });
}

export function useFollowRequests(direction: "received" | "sent", enabled = true) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: relationshipKeys.requests(accountId, direction),
    queryFn: ({ signal }) => readAllPages((options) => api.followRequests(direction, options), signal),
    enabled: !!accountId && enabled,
  });
}

export function useDecideFollowRequest() {
  return useRelationshipMutation(({ id, decision }: { id: string; decision: Schema["FollowDecision"]["decision"] }) =>
    api.decideFollowRequest(id, decision));
}

export function useCloseFriends(enabled = true) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: relationshipKeys.closeFriends(accountId),
    queryFn: ({ signal }) => readAllPages(api.closeFriends, signal),
    enabled: !!accountId && enabled,
  });
}

export function useSetCloseFriend() {
  return useRelationshipMutation(({ id, closeFriend }: { id: string; closeFriend: boolean }) =>
    api.setCloseFriend(id, closeFriend));
}

export function useBlockedProfiles(enabled = true) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: relationshipKeys.blocks(accountId),
    queryFn: ({ signal }) => readAllPages(api.blocks, signal),
    enabled: !!accountId && enabled,
  });
}

export function useSetBlocked() {
  return useRelationshipMutation(({ id, blocked }: { id: string; blocked: boolean }) =>
    api.setBlocked(id, blocked));
}

export function useReport() {
  return useMutation({ mutationFn: (submission: Schema["ReportSubmission"]) => api.report(submission) });
}
