"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { isDataError } from "@/lib/data/errors";
import { posts } from "@/lib/data/posts";
import type { PostChange } from "@/lib/data/types";
import { isCurrentAccount } from "@/shared/query/account";
import { keys } from "@/shared/query/keys";

/** Posts at a place that I may see. */
export function usePlacePosts(placeId: string) {
  const accountId = useAccountId();
  return useInfiniteQuery({
    queryKey: keys.placePosts(accountId, placeId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => posts.atPlace(placeId, pageParam ?? undefined),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    select: (data) => ({ items: data.pages.flatMap((page) => page.items) }),
    enabled: !!accountId && !!placeId,
  });
}

export function useCreatePost() {
  const refresh = useRefreshPosts();
  return useMutation({ mutationFn: posts.create, onSuccess: refresh });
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

/** After a post is written, edited or deleted: the place's posts, the feed and the post itself. */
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

/** Done, or the post is gone or no longer mine (deleted elsewhere): the lists show it as it is. */
const changedOrGone = (error: unknown) =>
  !error || isDataError(error, "notFound") || isDataError(error, "forbidden");

export function useUpdatePost() {
  const refresh = useRefreshPosts();
  return useMutation({
    mutationFn: ({ postId, change }: { postId: string; change: PostChange }) => posts.update(postId, change),
    onSettled: (_data, error) => (changedOrGone(error) ? refresh() : undefined),
  });
}

export function useDeletePost() {
  const refresh = useRefreshPosts();
  return useMutation({
    mutationFn: posts.delete,
    onSettled: (_data, error) => (changedOrGone(error) ? refresh() : undefined),
  });
}
