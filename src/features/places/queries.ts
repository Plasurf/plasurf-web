"use client";
import { keepPreviousData, queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RecordPatch } from "../../lib/data/types";
import { AFFECTED_BY, keys, refreshScopes } from "../../shared/query/keys";
import { DataError } from "../../lib/data/errors";
import { useAccountId, usePublicDataReady } from "../auth/queries";
import { places } from "@/lib/data/places";
import { records } from "@/lib/data/records";
import { updateRecordCache } from "./cache";
import { MAP_PAGE_LIMIT, snapArea, type MapArea } from "./map-area";

// Explore queries share the "explore" scope so saves and follows refresh them
// (AFFECTED_BY in shared/query/keys.ts).
export function usePlaceSearch(query: string, { enabled = true } = {}) {
  const accountId = useAccountId();
  const ready = usePublicDataReady();
  return useQuery({
    queryKey: keys.placeSearch(accountId, query),
    enabled: ready && !!query && enabled,
    queryFn: () => places.search(query),
    // The first page: screens list the best matches.
    select: (page) => page.items,
  });
}

/** Places of one category (GET /places?categoryCode), a page at a time. */
export function usePlacesInCategory(code: string | undefined) {
  const accountId = useAccountId();
  const ready = usePublicDataReady();
  return useInfiniteQuery({
    queryKey: keys.placesInCategory(accountId, code ?? ""),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => places.inCategory(code!, pageParam ?? undefined),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    select: (data) => data.pages.flatMap((page) => page.items),
    enabled: ready && !!code,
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
  const ready = usePublicDataReady();
  const snapped = area && snapArea(area);
  // Only a keyword search orders by distance from the centre; without one the
  // centre would only split the cache for the same bounds.
  const keyArea = snapped && (query ? snapped : snapped.bounds);
  return useQuery({
    queryKey: keys.placeArea(accountId, query, keyArea),
    // Friends' places need a member; a keyword search works for guests too.
    enabled: (query ? ready : !!accountId) && !!snapped,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { bounds, center } = snapped!;
      const area = { bounds, center, limit: MAP_PAGE_LIMIT };
      const page = query ? await places.searchArea(area, query) : await places.followingInArea(area);
      return { ...page, area: snapped! };
    },
  });
}

export const placeOptions = (accountId: string | null, id: string) =>
  queryOptions({
    queryKey: keys.place(accountId, id),
    queryFn: () => places.get(id),
    enabled: !!accountId && !!id,
  });
export const recordOptions = (
  accountId: string | null,
  view: "saved" | "recorded",
) =>
  queryOptions({
    queryKey: keys.records(accountId, view),
    queryFn: () => records.mine(view),
    enabled: !!accountId,
  });
export function usePlace(id: string) {
  const ready = usePublicDataReady();
  return useQuery({ ...placeOptions(useAccountId(), id), enabled: ready && !!id });
}
export function useMyRecords(view: "saved" | "recorded") {
  return useQuery(recordOptions(useAccountId(), view));
}
/** Friends' reviews of a place, a page at a time (`data.items` holds the pages read so far). */
export function useFollowingRecords(id: string, { enabled = true } = {}) {
  const accountId = useAccountId();
  return useInfiniteQuery({
    queryKey: keys.friendReviews(accountId, id),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => records.friendsReviews(id, pageParam ?? undefined),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    select: (data) => ({ ...data, items: data.pages.flatMap((page) => page.items) }),
    enabled: enabled && !!accountId && !!id,
  });
}
/** One representative review by id, e.g. the review a NEW pin was chosen for. */
export function useRepresentativeReview(reviewId: string | undefined) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.reviewById(accountId, reviewId ?? ""),
    queryFn: () => records.review(reviewId!),
    enabled: !!accountId && !!reviewId,
  });
}
export function usePlaceSavers(id: string) {
  const accountId = useAccountId();
  return useInfiniteQuery({
    queryKey: keys.savers(accountId, id),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => places.savers(id, pageParam ?? undefined),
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
  const ready = usePublicDataReady();
  return useQuery({
    queryKey: keys.placeOptions(accountId),
    queryFn: places.options,
    enabled: ready && enabled,
    staleTime: Infinity,
  });
}
export function usePatchRecord() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: RecordPatch }) =>
      records.update(id, patch),
    onSuccess: (record, { id }) =>
      updateRecordCache(client, accountId, id, record),
    // The review changed elsewhere: read the latest record; the screen keeps
    // what the member was writing (policy: 대표 리뷰 — 버전 확인).
    onError: (error, { id }) => {
      if (error instanceof DataError && error.code === "REVIEW_CHANGED")
        void Promise.all([
          client.invalidateQueries({ queryKey: keys.place(accountId, id) }),
          refreshScopes(client, accountId, AFFECTED_BY.myRecord),
        ]);
    },
  });
}

