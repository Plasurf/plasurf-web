"use client";
import { useQuery } from "@tanstack/react-query";
import { useCursorList } from "@/shared/query/cursor-list";
import { feed } from "@/lib/data/feed";
import { places } from "@/lib/data/places";
import { keys } from "../../shared/query/keys";
import { useAccountId, usePublicDataReady } from "../auth/queries";

/** The home feed: posts and reviews, already in policy order, a page at a time. */
export function useHomeTimeline() {
  const accountId = useAccountId();
  const query = useCursorList({
    queryKey: keys.homeFeed(accountId),
    fetchPage: (cursor) => feed.home(cursor),
    enabled: !!accountId,
  });
  return {
    items: query.items,
    busy: query.isPending,
    error: query.error?.message ?? "",
    more: query,
  };
}

export function useDiscoveryPlaces() {
  const accountId = useAccountId();
  const ready = usePublicDataReady();
  return useQuery({
    queryKey: keys.discoveryPlaces(accountId),
    queryFn: () => places.recommended(),
    // Members only: guests get no recommendations (API: 추천 장소).
    enabled: ready && !!accountId,
    // One page: suggestions and the explore shelves are built from it.
    select: (page) => page.items,
  });
}
