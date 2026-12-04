import type { MockEngine } from "../mock/engine";
import { DataError } from "./errors";

// Mock binding for the data clients: calls the in-browser store directly (no
// HTTP), with a little latency and copied results like a network round trip.
// The Mock panel sets the latency and which calls fail (store settings).

/** Every data function's "area.method" name, for the Mock panel's failure list. */
export const mockFunctionNames: string[] = [];

const FAILURE_MESSAGE: Record<DataError["kind"], string> = {
  invalid: "입력을 확인해 주세요. (Mock 장애)",
  unauthenticated: "로그인 후 이용할 수 있어요. (Mock 장애)",
  forbidden: "볼 수 없는 내용이에요. (Mock 장애)",
  notFound: "찾을 수 없어요. (Mock 장애)",
  conflict: "상태가 바뀌었어요. 다시 시도해 주세요. (Mock 장애)",
  unavailable: "잠시 후 다시 시도해 주세요. (Mock 장애)",
};

/**
 * Browser tests can also make a call fail directly, keyed "area.method":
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
  const store = mockEngine();
  const dev = store.settings();
  await new Promise((resolve) => setTimeout(resolve, dev.latency));
  try {
    const injected = name && typeof window !== "undefined" ? window.__plasurfFailures?.[name] : undefined;
    if (injected) throw new DataError(injected.code, injected.message, injected.kind ?? "unavailable");
    if (name) {
      const kind = dev.failAll ? "unavailable" : dev.failures[name];
      if (kind) throw new DataError("MOCK_FAILURE", FAILURE_MESSAGE[kind], kind);
    }
    return structuredClone(await run(store));
  } catch (error) {
    const failure = error instanceof DataError ? error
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
  for (const method of Object.keys(implementation)) mockFunctionNames.push(`${area}.${method}`);
  return Object.fromEntries(
    Object.entries(implementation).map(([method, run]) => [
      method,
      (...args: unknown[]) => runMock((store) => (run as (store: MockEngine, ...rest: unknown[]) => unknown)(store, ...args), `${area}.${method}`),
    ]),
  ) as unknown as C;
}
