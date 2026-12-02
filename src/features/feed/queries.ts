"use client";
import { useQuery } from "@tanstack/react-query";
import { discoverySource } from "@/lib/discovery/source";
import { readAllPages } from "@/lib/api/pagination";
import { api } from "../../lib/api/client";
import { keys } from "../../shared/query/keys";
import { useAccountId } from "../auth/queries";

export function useFeed() {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "feed"],
    queryFn: ({ signal }) => readAllPages(api.feed, signal),
    enabled: !!accountId,
  });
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
  return useQuery({ queryKey: [...keys.account(accountId), "discovery-places"], queryFn: discoverySource.places, enabled: !!accountId });
}
