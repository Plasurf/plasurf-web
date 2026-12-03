import { ApiError } from "../api/types";
import type { MockEngine } from "../mock/engine";
import { DataError } from "./errors";

// Mock binding for the data clients: calls the in-browser store directly (no
// HTTP), with a little latency and copied results like a network round trip.
const LATENCY = 80;

const kindOf = (status: number): DataError["kind"] =>
  status === 401 ? "unauthenticated" : status === 403 ? "forbidden" : status === 404 ? "notFound"
    : status === 409 ? "conflict" : status >= 500 ? "unavailable" : "invalid";

export async function runMock<T>(run: (store: MockEngine) => T | Promise<T>): Promise<T> {
  const { mockEngine } = await import("../mock/instance");
  await new Promise((resolve) => setTimeout(resolve, LATENCY));
  try {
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
