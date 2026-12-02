import { ApiError, type Page } from "../api/types";
export function paginate<T>(items: T[], params: URLSearchParams): Page<T> {
  const cursor = params.get("cursor") ?? "0";
  const limit = Number(params.get("limit") ?? 20);
  if (!/^\d+$/.test(cursor) || !Number.isSafeInteger(Number(cursor)) || !Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new ApiError("VALIDATION_FAILED", "목록 조회 조건을 확인해 주세요.", 400);
  const offset = Number(cursor);
  return { items: items.slice(offset, offset + limit), nextCursor: offset + limit < items.length ? String(offset + limit) : null };
}
