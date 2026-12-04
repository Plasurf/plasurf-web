import type { Page } from "../data/types";

/** The largest page the API serves. */
export const MAX_PAGE = 100;

/**
 * Every item of a cursor list, for screens that look items up in the whole
 * list (my records, close friends, blocks, a profile's saved places).
 */
export async function allPages<T>(read: (cursor: string | undefined) => Promise<Page<T>>): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  do {
    const page = await read(cursor);
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return items;
}
