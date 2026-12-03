import { ApiError } from "../api/types";
import type { MockEngine } from "../mock/engine";
import { DataError } from "./errors";

// Mock binding for the data clients: calls the in-browser store directly (no
// HTTP), with a little latency and copied results like a network round trip.
const LATENCY = 80;

const kindOf = (status: number): DataError["kind"] =>
  status === 401 ? "unauthenticated" : status === 403 ? "forbidden" : status === 404 ? "notFound"
    : status === 409 ? "conflict" : status >= 500 ? "unavailable" : "invalid";

/**
 * Browser tests can make a client function fail, keyed "area.method":
 * `window.__plasurfFailures = { "records.friendsReviews": { code, message } }`.
 */
type InjectedFailure = { code: string; message: string; kind?: DataError["kind"] };
declare global {
  interface Window {
    __plasurfFailures?: Record<string, InjectedFailure>;
  }
}

export async function runMock<T>(run: (store: MockEngine) => T | Promise<T>, name?: string): Promise<T> {
  const { mockEngine } = await import("../mock/instance");
  await new Promise((resolve) => setTimeout(resolve, LATENCY));
  try {
    const injected = name && typeof window !== "undefined" ? window.__plasurfFailures?.[name] : undefined;
    if (injected) throw new DataError(injected.code, injected.message, injected.kind ?? "unavailable");
    return structuredClone(await run(mockEngine()));
  } catch (error) {
    const failure = error instanceof DataError ? error
      : error instanceof ApiError ? new DataError(error.code, error.message, kindOf(error.status))
        : new DataError("UNEXPECTED_ERROR", "요청을 처리하지 못했어요.", "unavailable");
    if (failure.kind === "unauthenticated" && typeof window !== "undefined")
      window.dispatchEvent(new Event("plasurf:session-expired"));
    throw failure;
  }
}

/**
 * Declare a client's mock implementation: each method gets the store first,
 * and runs through runMock under the name "area.method".
 */
export function mockClient<C extends Record<string, (...args: never[]) => Promise<unknown>>>(
  area: string,
  implementation: { [K in keyof C]: (store: MockEngine, ...args: Parameters<C[K]>) => Awaited<ReturnType<C[K]>> | Promise<Awaited<ReturnType<C[K]>>> },
): C {
  return Object.fromEntries(
    Object.entries(implementation).map(([method, run]) => [
      method,
      (...args: unknown[]) => runMock((store) => (run as (store: MockEngine, ...rest: unknown[]) => unknown)(store, ...args), `${area}.${method}`),
    ]),
  ) as unknown as C;
}
