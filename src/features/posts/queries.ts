"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { posts } from "@/lib/data/posts";
import { isCurrentAccount } from "@/shared/query/account";
import { keys } from "@/shared/query/keys";

/** Posts at a place that I may see. */
export function usePlacePosts(placeId: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.posts(accountId), placeId],
    queryFn: async () => ({ items: await posts.atPlace(placeId), nextCursor: null }),
    enabled: !!accountId && !!placeId,
  });
}

export function useCreatePost() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: posts.create,
    onSuccess: async () => {
      if (!isCurrentAccount(client, accountId)) return;
      // A new post shows at its place and in the home feed.
      await Promise.all([
        client.invalidateQueries({ queryKey: keys.posts(accountId) }),
        client.invalidateQueries({ queryKey: keys.followingReviewFeed(accountId) }),
      ]);
    },
  });
}
