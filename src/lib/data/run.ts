import { usesFakeServer } from "../api/transport";
import { DataError } from "./errors";

// What every data function goes through, whatever answers it (the mock
// store directly, or the member API): injected failures, one error type, and
// the session-expired signal.

/** Every data function's "area.method" name, for the Mock panel's failure list. */
export const dataFunctionNames: string[] = [];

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

const FAILURE_MESSAGE: Record<DataError["kind"], string> = {
  invalid: "입력을 확인해 주세요. (Mock 장애)",
  unauthenticated: "로그인 후 이용할 수 있어요. (Mock 장애)",
  forbidden: "볼 수 없는 내용이에요. (Mock 장애)",
  notFound: "찾을 수 없어요. (Mock 장애)",
  conflict: "상태가 바뀌었어요. 다시 시도해 주세요. (Mock 장애)",
  unavailable: "잠시 후 다시 시도해 주세요. (Mock 장애)",
};

/** The Mock panel's failures: only while the fake server (mock store) answers. */
async function panelFailures() {
  if (!usesFakeServer) return null;
  const { mockEngine } = await import("../mock/instance");
  return mockEngine().settings();
}

/** 401s about signing in, a sign-up or a withdrawal-recovery sign-in, not the member session. */
const OTHER_SESSIONS = new Set(["INVALID_CREDENTIALS", "SIGNUP_SESSION_UNAVAILABLE", "WITHDRAWAL_RECOVERY_UNAVAILABLE"]);

export async function runData<T>(name: string, run: () => Promise<T>): Promise<T> {
  try {
    const injected = typeof window !== "undefined" ? window.__plasurfFailures?.[name] : undefined;
    if (injected) throw new DataError(injected.code, injected.message, injected.kind ?? "unavailable");
    const panel = await panelFailures();
    const kind = panel && (panel.failAll ? "unavailable" : panel.failures[name]);
    if (kind) throw new DataError("MOCK_FAILURE", FAILURE_MESSAGE[kind], kind);
    return await run();
  } catch (error) {
    const failure = error instanceof DataError ? error
      : new DataError("UNEXPECTED_ERROR", "요청을 처리하지 못했어요.", "unavailable");
    if (failure.kind === "unauthenticated" && !OTHER_SESSIONS.has(failure.code) && typeof window !== "undefined")
      window.dispatchEvent(new Event("plasurf:session-expired"));
    throw failure;
  }
}

/** Declare a client: each method runs through runData under "area.method". */
export function dataClient<C extends Record<string, (...args: never[]) => Promise<unknown>>>(area: string, implementation: C): C {
  for (const method of Object.keys(implementation)) dataFunctionNames.push(`${area}.${method}`);
  return Object.fromEntries(
    Object.entries(implementation).map(([method, run]) => [
      method,
      (...args: unknown[]) => runData(`${area}.${method}`, () => (run as (...rest: unknown[]) => Promise<unknown>)(...args)),
    ]),
  ) as unknown as C;
}
