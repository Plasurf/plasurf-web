// Cursors handed to clients are opaque and bound to the path, the query
// (cursor and limit aside) and the caller they were issued for (API: 페이지
// 조회). A cursor used anywhere else is INVALID_CURSOR, raised where each
// route checks its cursor so the check order stays the API's.

/** What a route sees instead of a cursor that does not belong to this request. */
export const FOREIGN_CURSOR = "!";

function scope(path: string, query: URLSearchParams, caller: string) {
  const conditions = [...query.entries()]
    .filter(([name]) => name !== "cursor" && name !== "limit")
    .sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv));
  return JSON.stringify([path, conditions, caller]);
}

function encode(text: string) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(text: string) {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

/** The store's cursor inside the one a client sent, or FOREIGN_CURSOR. */
export function openCursor(sent: string, path: string, query: URLSearchParams, caller: string): string {
  try {
    const { cursor, bound } = JSON.parse(decode(sent)) as { cursor?: unknown; bound?: unknown };
    return typeof cursor === "string" && bound === scope(path, query, caller) ? cursor : FOREIGN_CURSOR;
  } catch {
    return FOREIGN_CURSOR;
  }
}

/** The answer with its `nextCursor` (if any) sealed for this path, query and caller. */
export function sealCursors<T>(answer: T, path: string, query: URLSearchParams, caller: string): T {
  if (!answer || typeof answer !== "object" || !("nextCursor" in answer)) return answer;
  const next = (answer as { nextCursor: unknown }).nextCursor;
  if (typeof next !== "string") return answer;
  return { ...answer, nextCursor: encode(JSON.stringify({ cursor: next, bound: scope(path, query, caller) })) };
}
