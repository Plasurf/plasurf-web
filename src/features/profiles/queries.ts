"use client";
import { useMemo } from "react";
import { useMutation, useInfiniteQuery, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api/client";
import type { ConnectionDirection, Schema } from "../../lib/api/types";
import { discoverySource } from "@/lib/discovery/source";
import { readAllPages } from "@/lib/api/pagination";
import { keys } from "../../shared/query/keys";
import { useAccountId } from "../auth/queries";
import { updateFollowCache } from "./cache";
import { isCurrentAccount } from "../../shared/query/account";
import { useMyRecords } from "../places/queries";
import { mergeProfileEntries } from "./collection";

export function useProfileCollection() {
  const saved = useMyRecords("saved");
  const recorded = useMyRecords("recorded");
  const entries = useMemo(
    () => mergeProfileEntries(saved.data?.items ?? [], recorded.data?.items ?? []),
    [saved.data, recorded.data],
  );
  return {
    entries,
    busy: saved.isPending || recorded.isPending,
    error: (saved.error ?? recorded.error)?.message ?? "",
  };
}

export function useMyProfile() {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.profile(accountId),
    queryFn: api.profile,
    enabled: !!accountId,
  });
}
const personOptions = (accountId: string | null, id: string) => ({
  queryKey: keys.person(accountId, id),
  queryFn: () => api.otherProfile(id),
  enabled: !!accountId && !!id,
});
export function useOtherProfile(id: string) {
  return useQuery(personOptions(useAccountId(), id));
}
export function useProfileSearch(query: string) {
  const accountId = useAccountId();
  return useInfiniteQuery({
    queryKey: [...keys.account(accountId), "profile-search", query],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => api.searchProfiles(query, { cursor: pageParam ?? undefined, signal }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: !!accountId && !!query,
  });
}
export function useProfileConnections(id: string, direction: ConnectionDirection) {
  const accountId = useAccountId();
  return useInfiniteQuery({
    queryKey: [...keys.account(accountId), "connections", id, direction],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.connections(id, direction, pageParam ?? undefined),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: !!accountId && !!id,
  });
}
export function useSuggestedProfiles() {
  const accountId = useAccountId();
  const candidates = useQuery({ queryKey: [...keys.account(accountId), "suggested-profiles"], queryFn: discoverySource.profiles, enabled: !!accountId });
  const profiles = useQueries({ queries: (candidates.data ?? []).map(({ profile }) => personOptions(accountId, profile.id)) });
  return { candidates, profiles };
}
export function useProfileCards(id: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "profile-cards", id],
    enabled: !!accountId && !!id,
    queryFn: async ({ signal }) => {
      const collection = await readAllPages((options) => api.profilePlaces(id, options), signal);
      signal.throwIfAborted();
      return collection.items;
    },
  });
}
export function useProfileRecord(profileId: string, placeId: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [
      ...keys.account(accountId),
      "profile-record",
      profileId,
      placeId,
    ],
    queryFn: () => api.profileRecord(profileId, placeId),
    enabled: !!accountId && !!profileId && !!placeId,
  });
}
export function useFollowProfile() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      profileId,
      follow,
    }: {
      profileId: string;
      follow: boolean;
    }) => {
      if (follow) await api.follow(profileId);
      else await api.unfollow(profileId);
      return api.otherProfile(profileId);
    },
    onSuccess: (person) => updateFollowCache(client, accountId, person),
  });
}
export function useUpdateProfile() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: Schema["ProfilePatch"]) => api.patchProfile(patch),
    onSuccess: (profile) => {
      if (isCurrentAccount(client, accountId))
        client.setQueryData(keys.profile(accountId), profile);
    },
  });
}
