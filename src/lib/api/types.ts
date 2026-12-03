import type { components } from "./schema";

export type Schema = components["schemas"];
export type ConnectionDirection = "followers" | "following";
// Places are domain types now (lib/data); kept here for unmigrated imports.
export type { Place, PlaceDetail } from "../data/types";
import type { Place } from "../data/types";
export type { PlaceRecord, RecordPatch } from "../data/types";
export type { MyProfile as Profile } from "../data/types";
export type Session = Schema["Session"];
export type { ReviewEntry as ReviewFeedEntry } from "../data/types";
export type Page<T> = { items: T[]; nextCursor: string | null };
export type { Post, NewPost } from "../data/types";

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
