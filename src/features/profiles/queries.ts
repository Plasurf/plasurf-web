"use client";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "../../lib/api/client";
import type { Schema } from "../../lib/api/types";
import { suggestedProfiles } from "../../lib/mock/suggestions";
import { keys } from "../../shared/query/keys";
import { useAccountId } from "../auth/queries";
import { placeOptions } from "../places/queries";
import { updateFollowCache } from "./cache";
import { isCurrentAccount } from "../../shared/query/account";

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
export function useSuggestedProfiles() {
  const accountId = useAccountId();
  return useQueries({
    queries: suggestedProfiles.map(({ profile }) =>
      personOptions(accountId, profile.id),
    ),
  });
}
export function useProfileCards(id: string) {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useQuery({
    queryKey: [...keys.account(accountId), "profile-cards", id],
    enabled: !!accountId && !!id,
    queryFn: async ({ signal }) => {
      const collection = await api.profilePlaces(id);
      signal.throwIfAborted();
      return Promise.all(
        collection.items.map(async (place) => {
          const detail = await client.ensureQueryData(
            placeOptions(accountId, place.id),
          );
          return {
            ...place,
            savedMemberCount: detail.savedMemberCount,
            savedByMe: detail.myRecord.saved,
          };
        }),
      );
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
