/** A failure the screens can explain; `code` names the policy rule involved. */
export class DataError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly kind: "invalid" | "unauthenticated" | "forbidden" | "notFound" | "conflict" | "unavailable",
    /** Seconds to wait before trying again (an API 429's Retry-After). */
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "DataError";
  }
}

/** Is this a DataError of the given kind? */
export function isDataError(error: unknown, kind: DataError["kind"]) {
  return error instanceof DataError && error.kind === kind;
}
