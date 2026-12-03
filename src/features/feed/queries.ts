"use client";
import { useQuery } from "@tanstack/react-query";
import { feed } from "@/lib/data/feed";
import { places } from "@/lib/data/places";
import { keys } from "../../shared/query/keys";
import { useAccountId, usePublicDataReady } from "../auth/queries";

/** Reviews of the profiles I follow (home map NEW and pins). */
export function useFollowingReviewFeed() {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.followingReviewFeed(accountId),
    queryFn: async () => ({ items: await feed.reviews(), nextCursor: null }),
    enabled: !!accountId,
  });
}

/** The home feed: posts and reviews, already in policy order. */
export function useHomeTimeline() {
  const accountId = useAccountId();
  const query = useQuery({
    queryKey: [...keys.followingReviewFeed(accountId), "home"],
    queryFn: feed.home,
    enabled: !!accountId,
  });
  return {
    items: query.data ?? [],
    busy: query.isPending,
    error: query.error?.message ?? "",
  };
}
export function useDiscoveryPlaces() {
  const accountId = useAccountId();
  const ready = usePublicDataReady();
  return useQuery({ queryKey: [...keys.account(accountId), "discovery-places"], queryFn: places.recommended, enabled: ready });
}
