"use client";
import { useMemo } from "react";
import { useMutation, useInfiniteQuery, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ConnectionDirection } from "../../lib/data/types";
import { profiles } from "@/lib/data/profiles";
import { relationships } from "@/lib/data/relationships";
import type { ProfilePatch } from "@/lib/data/types";
import { AFFECTED_BY, keys, refreshScopes } from "../../shared/query/keys";
import { useAccountId } from "../auth/queries";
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
    queryKey: keys.myProfile(accountId),
    queryFn: profiles.me,
    enabled: !!accountId,
  });
}
const personOptions = (accountId: string | null, id: string) => ({
  queryKey: keys.person(accountId, id),
  queryFn: () => profiles.get(id),
  enabled: !!accountId && !!id,
});
export function useOtherProfile(id: string) {
  return useQuery(personOptions(useAccountId(), id));
}
export function useProfileSearch(query: string) {
  const accountId = useAccountId();
  return useInfiniteQuery({
    queryKey: keys.profileSearch(accountId, query),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => profiles.search(query, pageParam ?? undefined),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: !!accountId && !!query,
  });
}
export function useProfileConnections(id: string, direction: ConnectionDirection) {
  const accountId = useAccountId();
  return useInfiniteQuery({
    queryKey: keys.connections(accountId, id, direction),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => profiles.connections(id, direction, pageParam ?? undefined),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: !!accountId && !!id,
  });
}
export function useSuggestedProfiles() {
  const accountId = useAccountId();
  const candidates = useQuery({ queryKey: keys.suggestedProfiles(accountId), queryFn: relationships.suggestions, enabled: !!accountId });
  const profiles = useQueries({ queries: (candidates.data ?? []).map(({ profile }) => personOptions(accountId, profile.id)) });
  return { candidates, profiles };
}
export function useProfileCards(id: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.profileCards(accountId, id),
    enabled: !!accountId && !!id,
    queryFn: () => profiles.savedPlaces(id),
  });
}
export function useProfileRecord(profileId: string, placeId: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.profileRecord(accountId, profileId, placeId),
    queryFn: () => profiles.review(profileId, placeId),
    enabled: !!accountId && !!profileId && !!placeId,
  });
}
export function useUpdateProfile() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfilePatch) => profiles.updateMe(patch),
    onSuccess: (profile) => {
      if (!isCurrentAccount(client, accountId)) return;
      client.setQueryData(keys.myProfile(accountId), profile);
      // Everything else showing it reloads in the background (not awaited: the form is done).
      void refreshScopes(client, accountId, AFFECTED_BY.myProfile);
    },
  });
}
