import { mockClient } from "./mock";
import type { FeedReview, MyPlaceEntry, Page, PlaceRecord, RecordPatch } from "./types";

/** Limits in code points (see text.ts). */
export const MAX_MEMO = 500;
export const MAX_REVIEW_TEXT = 2000;
export const MAX_REVIEW_PHOTOS = 10;

/**
 * The current profile's own records for places (product policy: 내 장소 기록의
 * 구성, 대표 리뷰) and the reviews of profiles it follows. Members only.
 */
export type RecordsClient = {
  /**
   * My places: "saved" (saved now) or "recorded" (any memo, visit status or
   * review, saved or not). Closed places stay listed.
   */
  mine(view: "saved" | "recorded"): Promise<Page<MyPlaceEntry>>;
  /**
   * Change some parts of my record. A new review needs a rating, text or
   * photo; emptying an existing one deletes it. Saving, memo and visit
   * status never touch the review.
   */
  update(placeId: string, patch: RecordPatch): Promise<PlaceRecord>;
  /** Reviews of the place by profiles I follow that I may see, newest first. */
  friendsReviews(placeId: string): Promise<FeedReview[]>;
};

export const records = mockClient<RecordsClient>("records", {
  mine: (store, view) => store.myPlaceRecords(view),
  update: (store, placeId, patch) => store.updatePlaceRecord(placeId, patch),
  friendsReviews: (store, placeId) => store.friendReviews(placeId),
});
