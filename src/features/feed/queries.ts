"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api/client";
import { keys } from "../../shared/query/keys";
import { useAccountId } from "../auth/queries";

export function useFeed() {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "feed"],
    queryFn: api.feed,
    enabled: !!accountId,
  });
}
export function useNotifications(enabled: boolean) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "notifications"],
    queryFn: api.notifications,
    enabled: !!accountId && enabled,
  });
}
