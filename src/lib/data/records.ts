import { api, ok } from "../api/client";
import { emptyRecord, toApiRecordPatch, toFeedReview, toPlace, toRecord } from "../api/convert";
import { DataError } from "./errors";
import { allPages, MAX_PAGE } from "../api/pages";
import { dataClient } from "./run";
import type { FeedReview, MyPlaceEntry, OwnReview, Page, PlaceRecord, RecordPatch, ReviewVersion } from "./types";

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
   * review, saved or not). Closed places stay listed. All of them: screens
   * look places up in this list.
   */
  mine(view: "saved" | "recorded"): Promise<Page<MyPlaceEntry>>;
  /**
   * Change some parts of my record. A new review needs a rating, text or
   * photo; emptying an existing one deletes it. Saving, memo and visit
   * status never touch the review. A review change names the review it is
   * based on (expectedReview); REVIEW_CHANGED when it changed meanwhile.
   */
  update(placeId: string, patch: RecordPatch): Promise<PlaceRecord>;
  /** My record of one place; an empty one when I have none yet. */
  get(placeId: string): Promise<PlaceRecord>;
  /** One representative review by id, if I may see it (a NEW pin's review). */
  review(reviewId: string): Promise<FeedReview>;
  /** Reviews of the place by profiles I follow that I may see, newest change first. */
  friendsReviews(placeId: string, cursor?: string): Promise<Page<FeedReview>>;
};

/** The review a change is based on, as `expectedReview` wants it. */
export function reviewVersion(review: OwnReview | null | undefined): ReviewVersion | null {
  return review ? { id: review.id, version: review.version } : null;
}

export const records = dataClient<RecordsClient>("records", {
  async mine(view) {
    const items = await allPages(async (cursor) => {
      const page = await ok(api.GET("/me/place-records", { params: { query: { view, cursor, limit: MAX_PAGE } } }));
      return {
        items: await Promise.all(page.items.map(async ({ place, record }) => ({ place: toPlace(place), record: await toRecord(record) }))),
        nextCursor: page.nextCursor,
      };
    });
    return { items, nextCursor: null };
  },
  async get(placeId) {
    try {
      return await toRecord(await ok(api.GET("/me/place-records/{placeId}", { params: { path: { placeId } } })));
    } catch (error) {
      // 404: no record yet (or no such place, which the API answers the same way).
      if (error instanceof DataError && error.kind === "notFound") return emptyRecord(placeId);
      throw error;
    }
  },
  update: async (placeId, patch) => toRecord(await ok(api.PATCH("/me/place-records/{placeId}", {
    params: { path: { placeId } },
    body: toApiRecordPatch(patch),
  }))),
  review: async (reviewId) => toFeedReview(await ok(api.GET("/representative-reviews/{reviewId}", { params: { path: { reviewId } } }))),
  async friendsReviews(placeId, cursor) {
    const page = await ok(api.GET("/places/{placeId}/representative-reviews", {
      params: { path: { placeId }, query: { scope: "following", cursor } },
    }));
    return { items: await Promise.all(page.items.map(toFeedReview)), nextCursor: page.nextCursor };
  },
});
