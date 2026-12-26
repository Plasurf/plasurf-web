import { DataError } from "../../data/errors";

// Pages over a list the store sorts whole. The next page starts after the
// last item handed out (API: 페이지 조회 — the cursor follows the sort key),
// so an item added in front between two pages does not come back again. The
// fake server's entrance binds each cursor to its path, query and caller
// (fake/cursors.ts); here it is `<offset>.<key of the last item>`.

const invalidCursor = () => new DataError("INVALID_CURSOR", "목록을 다시 불러와 주세요.", "invalid");

/** The identity of an item in a page: its id, or the id of what it is about. */
function keyOf(item: unknown): string {
  const value = item as Record<string, { id?: unknown } | unknown> | null;
  const nested = (name: string) => (value?.[name] as { id?: unknown } | undefined)?.id;
  const id = value?.id ?? nested("post") ?? nested("review") ?? nested("place") ?? nested("profile");
  return typeof id === "string" ? id : JSON.stringify(item);
}

/** A cursor this module wrote, or why not (`undefined`: none sent). */
export function readCursor(cursor: string | undefined): { offset: number; key: string } | undefined {
  if (cursor === undefined) return undefined;
  const match = /^(\d+)\.(.+)$/.exec(cursor);
  const offset = match ? Number(match[1]) : NaN;
  if (!match || !Number.isSafeInteger(offset)) throw invalidCursor();
  return { offset, key: decodeURIComponent(match[2]) };
}

export function pageAfter<T>(items: T[], cursor: string | undefined, limit: number): { items: T[]; nextCursor: string | null } {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw invalidCursor();
  const after = readCursor(cursor);
  // After the last item handed out; if it is gone since, about where it was.
  const found = after ? items.findIndex((item) => keyOf(item) === after.key) : -1;
  const start = !after ? 0 : found >= 0 ? found + 1 : Math.min(after.offset, items.length);
  const page = items.slice(start, start + limit);
  const end = start + page.length;
  return {
    items: page,
    nextCursor: end < items.length && page.length ? `${end}.${encodeURIComponent(keyOf(page[page.length - 1]))}` : null,
  };
}
