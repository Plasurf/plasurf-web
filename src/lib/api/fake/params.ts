import { DataError } from "../../data/errors";
import type { MockEngine } from "../../mock/engine";

// Reading query parameters the way the API validates them.

export function invalid(message = "요청 형식을 확인해 주세요.") {
  return new DataError("VALIDATION_FAILED", message, "invalid");
}

/** One value of a query parameter: sending the same one twice is 400 (API: 같은 쿼리를 여러 번). */
function single(query: URLSearchParams, name: string): string | null {
  const values = query.getAll(name);
  if (values.length > 1) throw invalid();
  return values[0] ?? null;
}

export function text(query: URLSearchParams, name: string): string | undefined {
  return single(query, name) ?? undefined;
}

export function number(query: URLSearchParams, name: string, { required = false } = {}): number | undefined {
  const raw = single(query, name);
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
  const raw = single(query, name);
  if (raw === null) {
    if (required) throw invalid();
    return undefined;
  }
  if (!values.includes(raw as T)) throw invalid();
  return raw as T;
}

/** Only these fields, and at least one (API: 빈 객체와 정하지 않은 필드는 400). */
export function onlyFields(body: unknown, fields: readonly string[]): asserts body is Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid();
  const keys = Object.keys(body);
  if (!keys.length || keys.some((key) => !fields.includes(key))) throw invalid();
}

/**
 * Text UTF-8 cannot store (a NUL, an unpaired surrogate) anywhere in a value:
 * refused as it is, not cleaned (policy: 공통 입력 기준).
 */
export function hasUnstorableText(value: unknown): boolean {
  if (typeof value === "string") return /\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(value);
  if (Array.isArray(value)) return value.some(hasUnstorableText);
  if (value && typeof value === "object") return Object.entries(value).some(([key, item]) => hasUnstorableText(key) || hasUnstorableText(item));
  return false;
}

/** Member-only routes answer guests with 401. */
export function requireMember(engine: MockEngine) {
  if (engine.session().state !== "authenticated")
    throw new DataError("AUTHENTICATION_REQUIRED", "로그인 후 이용할 수 있어요.", "unauthenticated");
}

/**
 * The cursor's form, checked before the target is looked up (API: `limit`,
 * the conditions, `cursor`, then 404). Returns it for the store.
 */
export function cursor(query: URLSearchParams): string | undefined {
  const raw = single(query, "cursor");
  if (raw !== null && !(/^\d+$/.test(raw) && Number.isSafeInteger(Number(raw))))
    throw new DataError("INVALID_CURSOR", "목록을 다시 불러와 주세요.", "invalid");
  return raw ?? undefined;
}

/** Offset pages over a list the store returns whole. */
export function pageOf<T>(items: T[], query: URLSearchParams) {
  const size = limit(query);
  const raw = single(query, "cursor");
  const offset = raw === null ? 0 : Number(raw);
  if (!Number.isSafeInteger(offset) || offset < 0)
    throw new DataError("INVALID_CURSOR", "목록을 다시 불러와 주세요.", "invalid");
  return { items: items.slice(offset, offset + size), nextCursor: offset + size < items.length ? String(offset + size) : null };
}
