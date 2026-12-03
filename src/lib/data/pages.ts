import type { Page } from "./types";
export type PageOptions = { cursor?: string; limit?: number; signal?: AbortSignal };
export function pageQuery(options: PageOptions = {}) {
  const params = new URLSearchParams();
  if (options.cursor) params.set("cursor", options.cursor);
  if (options.limit) params.set("limit", String(options.limit));
  return params.toString();
}
// Collections need complete data for local filters, counts and saved-state selectors.
export async function readAllPages<T>(read: (options: PageOptions) => Promise<Page<T>>, signal?: AbortSignal): Promise<Page<T>> {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    signal?.throwIfAborted();
    const page = await read({ cursor, limit: 100, signal });
    items.push(...page.items);
    if (!page.nextCursor) return { items, nextCursor: null };
    if (seen.has(page.nextCursor)) throw new Error("목록의 다음 페이지를 불러오지 못했어요.");
    seen.add(page.nextCursor);
    cursor = page.nextCursor;
  } while (cursor);
  return { items, nextCursor: null };
}
