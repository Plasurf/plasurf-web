/** A failure the screens can explain; `code` names the policy rule involved. */
export class DataError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly kind: "invalid" | "unauthenticated" | "forbidden" | "notFound" | "conflict" | "unavailable",
  ) {
    super(message);
    this.name = "DataError";
  }
}
