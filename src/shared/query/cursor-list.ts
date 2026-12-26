"use client";
import { useEffect, useMemo } from "react";
import { useInfiniteQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { DataError } from "@/lib/data/errors";
import type { Page } from "@/lib/data/types";

/**
 * A list read a page at a time with the API's cursors (API: 페이지 조회).
 * `items` holds the pages read so far, in order; the rest is the query
 * (hasNextPage, fetchNextPage, isPending, error, refetch…), and `retry`:
 * the page that failed again (a later one, or the list from its start).
 *
 * A cursor the API no longer takes (INVALID_CURSOR: the list or its
 * conditions changed under it) drops the pages and reads from the first
 * page again, as the API asks.
 */
export function useCursorList<T>({ queryKey, fetchPage, enabled = true }: {
  queryKey: QueryKey;
  fetchPage: (cursor?: string) => Promise<Page<T>>;
  enabled?: boolean;
}) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
  });
  // Only a later page sends a cursor, so only its failure can be this one.
  const cursorRefused = query.isFetchNextPageError && query.error instanceof DataError && query.error.code === "INVALID_CURSOR";
  useEffect(() => {
    if (cursorRefused) void client.resetQueries({ queryKey, exact: true });
    // The key is the list's identity; it is compared by value through the hash.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorRefused, client, JSON.stringify(queryKey)]);
  const items = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const retry = () => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch());
  return { ...query, items, retry };
}
