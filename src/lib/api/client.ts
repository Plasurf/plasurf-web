import createClient from "openapi-fetch";
import { DataError } from "../data/errors";
import type { components, paths } from "./schema";

// The member API client (contract: plasurf-docs design/api/openapi/member.yaml,
// types generated into schema.d.ts by `pnpm api:types`). Data clients call it
// and turn its answers into the domain types of lib/data/types.ts.
//
// Without NEXT_PUBLIC_API_BASE_URL the requests go to the fake server
// (lib/api/fake), which answers in the API's shape from the mock store, in
// the same JS context — no service worker (decision 0009).

export type ApiSchemas = components["schemas"];

const configuredBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
/** True while the fake server answers instead of a real member API. */
export const usesFakeServer = !configuredBase;
export const API_BASE_URL = configuredBase ?? "https://fake.plasurf.test/api/v1";

/**
 * Sends a request: to the fake server while it answers (API paths and its
 * stand-in object storage), otherwise over the network.
 */
export async function transport(request: Request): Promise<Response> {
  if (usesFakeServer) {
    const { fakeFetch } = await import("./fake/server");
    return fakeFetch(request);
  }
  return fetch(request);
}

export const api = createClient<paths>({ baseUrl: API_BASE_URL, fetch: transport });

const KIND_BY_STATUS: Record<number, DataError["kind"]> = {
  400: "invalid",
  401: "unauthenticated",
  403: "forbidden",
  404: "notFound",
  409: "conflict",
  429: "invalid",
};

/** An API error response as the DataError the screens understand. */
export function toDataError(status: number, body: unknown): DataError {
  const error = body as Partial<ApiSchemas["Error"]> | undefined;
  const kind = KIND_BY_STATUS[status] ?? "unavailable";
  if (!error?.code) return new DataError("UNEXPECTED_ERROR", "요청을 처리하지 못했어요.", kind);
  return new DataError(error.code, error.message ?? "요청을 처리하지 못했어요.", kind);
}

/**
 * The success body of an openapi-fetch call, or its error as a DataError.
 * A request that never got an answer is "unavailable".
 */
export async function ok<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let result: Awaited<typeof call>;
  try {
    result = await call;
  } catch (error) {
    if (error instanceof DataError) throw error;
    throw new DataError("NETWORK_UNAVAILABLE", "연결을 확인하고 다시 시도해 주세요.", "unavailable");
  }
  if (!result.response.ok) throw toDataError(result.response.status, result.error);
  return result.data as T;
}
