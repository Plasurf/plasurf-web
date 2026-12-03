import type { components } from "./schema";

export type Schema = components["schemas"];
export type ConnectionDirection = "followers" | "following";
// Places are domain types now (lib/data); kept here for unmigrated imports.
export type { Place, PlaceDetail } from "../data/types";
import type { Place } from "../data/types";
export type PlaceRecord = Schema["MyPlaceRecord"];
export type RecordPatch = Schema["MyPlaceRecordPatch"];
export type Profile = Schema["MemberProfile"];
export type Session = Schema["Session"];
// Embedded places use the domain place (its business status includes 휴업).
export type ReviewFeedEntry = Omit<Schema["FeedEntry"], "place"> & { place: Place };
export type Page<T> = { items: T[]; nextCursor: string | null };
export type Post = {
  id: string;
  author: Schema["ProfileSummary"];
  place: Pick<Place, "id" | "name" | "address">;
  text: string;
  photos: Schema["MediaRef"][];
  createdAt: string;
};
export type NewPost = { text: string; photoIds: string[]; placeId: string };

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
