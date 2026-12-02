import type { components } from "./schema";

export type Schema = components["schemas"];
export type ConnectionDirection = "followers" | "following";
export type Place = Schema["PlaceSummary"];
export type PlaceDetail = Schema["PlaceDetail"];
export type PlaceRecord = Schema["MyPlaceRecord"];
export type RecordPatch = Schema["MyPlaceRecordPatch"];
export type Profile = Schema["MemberProfile"];
export type Session = Schema["Session"];
export type FeedEntry = Schema["FeedEntry"];
export type Page<T> = { items: T[]; nextCursor: string | null };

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
