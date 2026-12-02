"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { api } from "@/lib/api/client";
import { readAllPages } from "@/lib/api/pagination";
import { mockMode } from "@/lib/api/runtime";
import { isCurrentAccount } from "@/shared/query/account";
import { keys } from "@/shared/query/keys";

export function usePostFeed(placeId?: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.posts(accountId), placeId ?? null],
    queryFn: ({ signal }) => readAllPages((options) => api.posts(options, placeId), signal),
    enabled: !!accountId && mockMode,
  });
}

export function useCreatePost() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.createPost,
    onSuccess: async () => {
      if (isCurrentAccount(client, accountId)) await client.invalidateQueries({ queryKey: keys.posts(accountId) });
    },
  });
}
