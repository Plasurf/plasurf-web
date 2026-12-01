"use client";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "../../lib/api/client";
import type { RecordPatch } from "../../lib/api/types";
import { keys } from "../../shared/query/keys";
import { useAccountId } from "../auth/queries";
import { places } from "./catalog";
import { updateRecordCache } from "./cache";

export function useExplorePlaces({
  query,
  scope,
  enabled = true,
}: {
  query: string;
  scope: "all" | "saved" | "following";
  enabled?: boolean;
}) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "explore", scope, query],
    enabled: !!accountId && enabled,
    queryFn: async () => {
      if (scope === "saved")
        return (await api.records("saved")).items.map((item) => item.place);
      if (scope === "following")
        return (
          await api.map({
            view: "following",
            limit: 20,
            bounds: { south: 37.53, north: 37.56, west: 127.03, east: 127.07 },
          })
        ).items;
      return query ? (await api.search(query)).items : places;
    },
  });
}

export const placeOptions = (accountId: string | null, id: string) =>
  queryOptions({
    queryKey: keys.place(accountId, id),
    queryFn: () => api.place(id),
    enabled: !!accountId && !!id,
  });
export const recordOptions = (
  accountId: string | null,
  view: "saved" | "recorded",
) =>
  queryOptions({
    queryKey: keys.records(accountId, view),
    queryFn: () => api.records(view),
    enabled: !!accountId,
  });
export function usePlace(id: string) {
  return useQuery(placeOptions(useAccountId(), id));
}
export function useMyRecords(view: "saved" | "recorded") {
  return useQuery(recordOptions(useAccountId(), view));
}
export function useFollowingRecords(id: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "following-records", id],
    queryFn: () => api.followingRecords(id),
    enabled: !!accountId && !!id,
  });
}
export function usePlaceSavers(id: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "savers", id],
    queryFn: () => api.savedByFollowing(id),
    enabled: !!accountId && !!id,
  });
}
export function usePlaceOptions() {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "place-options"],
    queryFn: api.options,
    enabled: !!accountId,
    staleTime: Infinity,
  });
}
export function usePatchRecord() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: RecordPatch }) =>
      api.patchRecord(id, patch),
    onSuccess: (record, { id }) =>
      updateRecordCache(client, accountId, id, record),
  });
}
