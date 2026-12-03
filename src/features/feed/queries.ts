"use client";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePostFeed } from "@/features/posts/queries";
import { places } from "@/lib/data/places";
import { readAllPages } from "@/lib/api/pagination";
import { mockMode } from "@/lib/api/runtime";
import { api } from "../../lib/api/client";
import { keys } from "../../shared/query/keys";
import { useAccountId, usePublicDataReady } from "../auth/queries";
import { buildHomeTimeline } from "./timeline";

export function useFollowingReviewFeed() {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.followingReviewFeed(accountId),
    queryFn: ({ signal }) => readAllPages(api.followingReviewFeed, signal),
    enabled: !!accountId,
  });
}

export function useHomeTimeline() {
  const reviews = useFollowingReviewFeed();
  const posts = usePostFeed();
  const items = useMemo(
    () => buildHomeTimeline(reviews.data?.items ?? [], posts.data?.items ?? []),
    [reviews.data, posts.data],
  );

  return {
    items,
    busy: reviews.isPending || (mockMode && posts.isPending),
    error: (reviews.error ?? posts.error)?.message ?? "",
  };
}
export function useNotifications(enabled: boolean) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "notifications"],
    queryFn: ({ signal }) => readAllPages(api.notifications, signal),
    enabled: !!accountId && enabled,
  });
}

export function useDiscoveryPlaces() {
  const accountId = useAccountId();
  const ready = usePublicDataReady();
  return useQuery({ queryKey: [...keys.account(accountId), "discovery-places"], queryFn: places.recommended, enabled: ready });
}
