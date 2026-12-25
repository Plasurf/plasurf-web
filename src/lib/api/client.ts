import { DataError } from "../data/errors";
import type { Contract, Error as ApiError } from "./contract";
import { sendWithToken } from "./session";
import { API_BASE_URL } from "./transport";

// The member API client, typed by the hand-written contract (contract.ts).
// Data clients call it and turn its answers into the domain types of
// lib/data/types.ts.
//
// Requests carry the member's access token (session.ts). Without
// NEXT_PUBLIC_API_BASE_URL they go to the fake server (lib/api/fake), which
// answers in the API's shape from the mock store, in the same JS context —
// no service worker (decision 0009).

export type * as Api from "./contract";

export { API_BASE_URL, transport, usesFakeServer } from "./transport";

type Method = keyof Contract;

/** No properties: what an object of only optional properties accepts. */
type Empty = Record<never, never>;
/** Whether a property of an operation must be given (not `prop?:`). */
type Required<O, K extends PropertyKey> = K extends keyof O ? (Empty extends Pick<O, K> ? false : true) : false;
type Part<O, K extends string> = K extends keyof O
  ? Required<O, K> extends true ? { [P in K]: O[K] } : { [P in K]?: O[K] }
  : { [P in K]?: never };

type Params<O> = Part<O, "path"> & Part<O, "query"> & Part<O, "header">;
type Init<O> = (Required<O, "path"> extends true ? { params: Params<O> }
  : Required<O, "query"> extends true ? { params: Params<O> }
  : Required<O, "header"> extends true ? { params: Params<O> } : { params?: Params<O> }) & Part<O, "body">;
/** The init may be left out when nothing in it is required. */
type Args<O> = Empty extends Init<O> ? [init?: Init<O>] : [init: Init<O>];

type Response<O> = O extends { response: infer R } ? R : never;
export type Result<T> = { data?: T; error?: unknown; response: globalThis.Response };

type Caller<M extends Method> = <P extends keyof Contract[M] & string>(
  path: P,
  ...init: Args<Contract[M][P]>
) => Promise<Result<Response<Contract[M][P]>>>;

type AnyInit = {
  params?: { path?: Record<string, unknown>; query?: Record<string, unknown>; header?: Record<string, string> };
  body?: unknown;
};

/** The address of a path with its `{name}` parts and query filled in. */
function address(path: string, init?: AnyInit) {
  const filled = path.replace(/\{(\w+)\}/g, (_match, key: string) => encodeURIComponent(String(init?.params?.path?.[key])));
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(init?.params?.query ?? {})) {
    if (value === undefined || value === null) continue;
    for (const item of Array.isArray(value) ? value : [value]) query.append(key, String(item));
  }
  return `${API_BASE_URL}${filled}${query.size ? `?${query}` : ""}`;
}

async function request(method: Method, path: string, init?: AnyInit): Promise<Result<unknown>> {
  const hasBody = init?.body !== undefined;
  const headers = new Headers(init?.params?.header);
  if (hasBody) headers.set("Content-Type", "application/json");
  const response = await sendWithToken(new Request(address(path, init), {
    method,
    headers,
    body: hasBody ? JSON.stringify(init.body) : undefined,
  }));
  // No body (204, a redirect) reads as undefined; a body that is not JSON too.
  const text = response.status === 204 ? "" : await response.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : undefined;
  } catch {
    parsed = undefined;
  }
  return response.ok ? { data: parsed, response } : { error: parsed, response };
}

function caller<M extends Method>(method: M): Caller<M> {
  return ((path: string, init?: AnyInit) => request(method, path, init)) as Caller<M>;
}

export const api = {
  GET: caller("GET"),
  POST: caller("POST"),
  PUT: caller("PUT"),
  PATCH: caller("PATCH"),
  DELETE: caller("DELETE"),
};

const KIND_BY_STATUS: Record<number, DataError["kind"]> = {
  400: "invalid",
  401: "unauthenticated",
  403: "forbidden",
  404: "notFound",
  409: "conflict",
  429: "invalid",
};

/** An API error response as the DataError the screens understand. */
export function toDataError(status: number, body: unknown, headers?: Headers): DataError {
  const error = body as Partial<ApiError> | undefined;
  const kind = KIND_BY_STATUS[status] ?? "unavailable";
  // Retry-After in seconds (the API sends it with its limits, 429).
  const retryAfter = Number(headers?.get("Retry-After") ?? NaN);
  const wait = Number.isFinite(retryAfter) && retryAfter >= 0 ? Math.ceil(retryAfter) : undefined;
  if (!error?.code) return new DataError("UNEXPECTED_ERROR", "요청을 처리하지 못했어요.", kind, wait);
  return new DataError(error.code, error.message ?? "요청을 처리하지 못했어요.", kind, wait);
}

/**
 * The success body of an API call, or its error as a DataError.
 * A request that never got an answer is "unavailable".
 */
export async function ok<T>(call: Promise<Result<T>>): Promise<T> {
  let result: Result<T>;
  try {
    result = await call;
  } catch (error) {
    if (error instanceof DataError) throw error;
    throw new DataError("NETWORK_UNAVAILABLE", "연결을 확인하고 다시 시도해 주세요.", "unavailable");
  }
  if (!result.response.ok) throw toDataError(result.response.status, result.error, result.response.headers);
  return result.data as T;
}
