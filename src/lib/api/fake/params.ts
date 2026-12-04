import { DataError } from "../../data/errors";
import type { MockEngine } from "../../mock/engine";

// Reading query parameters the way the API validates them.

export function invalid(message = "요청 형식을 확인해 주세요.") {
  return new DataError("VALIDATION_FAILED", message, "invalid");
}

export function text(query: URLSearchParams, name: string): string | undefined {
  return query.get(name) ?? undefined;
}

export function number(query: URLSearchParams, name: string, { required = false } = {}): number | undefined {
  const raw = query.get(name);
  if (raw === null) {
    if (required) throw invalid();
    return undefined;
  }
  const value = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(value)) throw invalid();
  return value;
}

/** `limit` is an integer 1..max (the API's default 20, max 100 unless stated). */
export function limit(query: URLSearchParams, fallback = 20, max = 100): number {
  const value = number(query, "limit") ?? fallback;
  if (!Number.isInteger(value) || value < 1 || value > max) throw invalid();
  return value;
}

export function oneOf<T extends string>(query: URLSearchParams, name: string, values: readonly T[], { required = false } = {}): T | undefined {
  const raw = query.get(name);
  if (raw === null) {
    if (required) throw invalid();
    return undefined;
  }
  if (!values.includes(raw as T)) throw invalid();
  return raw as T;
}

/** Member-only routes answer guests with 401. */
export function requireMember(engine: MockEngine) {
  if (engine.session().state !== "authenticated")
    throw new DataError("AUTHENTICATION_REQUIRED", "로그인 후 이용할 수 있어요.", "unauthenticated");
}

/** Offset pages over a list the store returns whole. */
export function pageOf<T>(items: T[], query: URLSearchParams) {
  const size = limit(query);
  const raw = query.get("cursor");
  const offset = raw === null ? 0 : Number(raw);
  if (!Number.isSafeInteger(offset) || offset < 0)
    throw new DataError("INVALID_CURSOR", "목록을 다시 불러와 주세요.", "invalid");
  return { items: items.slice(offset, offset + size), nextCursor: offset + size < items.length ? String(offset + size) : null };
}
