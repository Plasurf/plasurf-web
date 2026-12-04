"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { posts } from "@/lib/data/posts";
import type { PostChange } from "@/lib/data/types";
import { isCurrentAccount } from "@/shared/query/account";
import { keys } from "@/shared/query/keys";

/** Posts at a place that I may see. */
export function usePlacePosts(placeId: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.placePosts(accountId, placeId),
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
        client.invalidateQueries({ queryKey: keys.reviewFeed(accountId) }),
      ]);
    },
  });
}

/** One post, for its edit screen. */
export function usePost(postId: string) {
  const accountId = useAccountId();
  return useQuery({
    queryKey: keys.post(accountId, postId),
    queryFn: () => posts.get(postId),
    enabled: !!accountId && !!postId,
  });
}

/** After an edit or delete: the place's posts, the feed and the post itself. */
function useRefreshPosts() {
  const accountId = useAccountId();
  const client = useQueryClient();
  return async () => {
    if (!isCurrentAccount(client, accountId)) return;
    await Promise.all([
      client.invalidateQueries({ queryKey: keys.posts(accountId) }),
      client.invalidateQueries({ queryKey: keys.reviewFeed(accountId) }),
    ]);
  };
}

export function useUpdatePost() {
  const refresh = useRefreshPosts();
  return useMutation({
    mutationFn: ({ postId, change }: { postId: string; change: PostChange }) => posts.update(postId, change),
    onSuccess: refresh,
  });
}

export function useDeletePost() {
  const refresh = useRefreshPosts();
  return useMutation({ mutationFn: posts.delete, onSuccess: refresh });
}
