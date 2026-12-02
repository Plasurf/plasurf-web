"use client";
import { keepPreviousData, queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api/client";
import type { RecordPatch, Schema } from "../../lib/api/types";
import { keys } from "../../shared/query/keys";
import { useAccountId } from "../auth/queries";
import { readAllPages } from "@/lib/api/pagination";
import { discoverySource } from "@/lib/discovery/source";
import { updateRecordCache } from "./cache";
import { MAP_PAGE_LIMIT, snapArea, type MapArea } from "./map-area";

// Explore queries share the "explore" key so saves and follows refresh them
// (see the invalidation in places/cache.ts and profiles/cache.ts).
export function usePlaceSearch(query: string, { enabled = true } = {}) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "explore", "search", query],
    enabled: !!accountId && !!query && enabled,
    queryFn: async ({ signal }) =>
      (await readAllPages((options) => api.search(query, options), signal)).items,
  });
}

export { MAP_PAGE_LIMIT, type MapArea } from "./map-area";

// The map in explore treats the visible area as the search condition:
// a keyword searches places nearby (closest first), no keyword shows what
// people I follow saved in that area.
// One page per area: the map draws a capped, ranked subset anyway, and
// following every cursor of a zoomed-out city would mean dozens of requests
// per pan. `truncated` says the area holds more than was returned.
export function useAreaPlaces(area: MapArea | undefined, query: string) {
  const accountId = useAccountId();
  const snapped = area && snapArea(area);
  // Only a keyword search orders by distance from the centre; without one the
  // centre would only split the cache for the same bounds.
  const keyArea = snapped && (query ? snapped : snapped.bounds);
  return useQuery({
    queryKey: [...keys.account(accountId), "explore", "area", query, keyArea],
    enabled: !!accountId && !!snapped,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const { bounds, center } = snapped!;
      const base = { bounds, limit: MAP_PAGE_LIMIT };
      const page = await api.map(query ? { ...base, view: "search", query, origin: center } : { ...base, view: "following" }, signal);
      return { items: page.items, truncated: page.nextCursor !== null, area: snapped! };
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
