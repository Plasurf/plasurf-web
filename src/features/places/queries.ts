"use client";
import { queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api/client";
import type { RecordPatch } from "../../lib/api/types";
import { keys } from "../../shared/query/keys";
import { useAccountId } from "../auth/queries";
import { readAllPages } from "@/lib/api/pagination";
import { discoverySource } from "@/lib/discovery/source";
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
    queryFn: async ({ signal }) => {
      if (scope === "saved")
        return (await readAllPages((options) => api.records("saved", undefined, options), signal)).items.map((item) => item.place);
      if (scope === "following")
        return (await readAllPages((options) => api.map({
          view: "following", limit: options.limit ?? 100, cursor: options.cursor,
          bounds: { south: 37.53, north: 37.56, west: 127.03, east: 127.07 },
        }, signal), signal)).items;
      return query ? (await readAllPages((options) => api.search(query, options), signal)).items : discoverySource.places();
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
    queryFn: ({ signal }) => readAllPages((options) => api.records(view, undefined, options), signal),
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
    queryFn: ({ signal }) => readAllPages((options) => api.followingRecords(id, options), signal),
    enabled: !!accountId && !!id,
  });
}
export function usePlaceSavers(id: string) {
  const accountId = useAccountId();
  return useInfiniteQuery({
    queryKey: [...keys.account(accountId), "savers", id, "pages"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.savedByFollowing(id, pageParam ?? undefined),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    select: (data) => ({
      items: data.pages.flatMap((page) => page.items),
      nextCursor: data.pages.at(-1)?.nextCursor ?? null,
    }),
    enabled: !!accountId && !!id,
  });
}
export function usePlaceOptions(enabled = true) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "place-options"],
    queryFn: api.options,
    enabled: !!accountId && enabled,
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

export function usePlaceDescription(id: string) {
  return useQuery({ queryKey: ["place-description", id], queryFn: () => discoverySource.description(id) });
}
