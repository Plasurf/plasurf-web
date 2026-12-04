import { DataError } from "../../data/errors";
import type { RecordPatch } from "../../data/types";
import { apiPlaceSummary, apiRecord, apiRepresentativeReview, recordExists, reviewVersionFor } from "./convert";
import { invalid, limit, oneOf, requireMember, text } from "./params";
import { route } from "./router";

// My place records and representative reviews (member.yaml → member/records.yaml).

route("get", "/me/place-records", ({ engine, query }) => {
  requireMember(engine);
  const view = oneOf(query, "view", ["all", "saved", "recorded"] as const, { required: true })!;
  const page = engine.myPlaceRecords(view, {
    visitStatus: oneOf(query, "visitStatus", ["wantToGo", "visited", "unset"] as const),
    visibility: oneOf(query, "visibility", ["public", "closeFriends", "private"] as const),
    q: text(query, "q"),
  }, text(query, "cursor"), limit(query));
  return {
    items: page.items.map(({ place, record }) => ({ place: apiPlaceSummary(place), record: apiRecord(record) })),
    nextCursor: page.nextCursor,
  };
});

route("get", "/me/place-records/{placeId}", ({ engine, params }) => {
  requireMember(engine);
  const { myRecord } = engine.placeDetail(params.placeId);
  if (!recordExists(myRecord)) throw new DataError("NOT_FOUND", "기록이 없어요.", "notFound");
  return apiRecord(myRecord);
});

route("patch", "/me/place-records/{placeId}", ({ engine, params, body }) => {
  requireMember(engine);
  if (!body || typeof body !== "object") throw invalid();
  // Only the fields sent change, so copy exactly those.
  const patch: RecordPatch = {};
  if ("saved" in body) patch.saved = body.saved;
  if ("savedPlaceIconCode" in body) patch.savedPlaceIconCode = body.savedPlaceIconCode;
  if ("memo" in body) patch.memo = body.memo;
  if ("visitStatus" in body) patch.visitStatus = body.visitStatus;
  if ("visibility" in body) patch.visibility = body.visibility;
  if ("expectedReview" in body) patch.expectedReview = body.expectedReview;
  if ("representativeReview" in body) {
    const review = body.representativeReview;
    patch.representativeRecord = review === null || review === undefined ? null : {
      ...("rating" in review ? { rating: review.rating } : {}),
      ...("text" in review ? { review: review.text } : {}),
      ...("photoIds" in review ? { photoIds: review.photoIds } : {}),
    };
  }
  return apiRecord(engine.updatePlaceRecord(params.placeId, patch));
});

route("get", "/places/{placeId}/representative-reviews", ({ engine, params, query }) => {
  requireMember(engine);
  const scope = oneOf(query, "scope", ["following"] as const);
  const profileId = text(query, "profileId");
  if (!scope === !profileId) throw invalid("지인 리뷰와 작성자 중 하나를 지정해 주세요.");
  if (profileId) {
    if (query.has("cursor") || query.has("limit")) throw invalid();
    engine.placeDetail(params.placeId);
    try {
      const review = engine.profileReview(profileId, params.placeId);
      return { items: [apiRepresentativeReview(review, reviewVersionFor(engine, review.id))], nextCursor: null };
    } catch (error) {
      if (error instanceof DataError && error.code === "REVIEW_NOT_FOUND") return { items: [], nextCursor: null };
      throw error;
    }
  }
  const page = engine.friendReviews(params.placeId, text(query, "cursor"), limit(query));
  return { items: page.items.map((review) => apiRepresentativeReview(review, reviewVersionFor(engine, review.id))), nextCursor: page.nextCursor };
});

route("get", "/representative-reviews/{reviewId}", ({ engine, params }) => {
  requireMember(engine);
  const review = engine.visibleReview(params.reviewId);
  return apiRepresentativeReview(review, reviewVersionFor(engine, review.id));
});
