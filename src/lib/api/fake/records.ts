import type { RecordPatch } from "../../data/types";
import { apiPlaceSummary, apiRecord, apiRepresentativeReview } from "./convert";
import { invalid, limit, oneOf, requireMember, text } from "./params";
import { route } from "./router";
import { emptyRecord } from "../convert";

// My place records and representative reviews (member.yaml → member/records.yaml).

const RECORD_FIELDS = ["saved", "savedPlaceIconCode", "memo", "visitStatus", "visibility", "representativeReview", "expectedReview"];
const REVIEW_FIELDS = ["rating", "text", "photoIds"];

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
  // 404 only when the place is missing (placeDetail); no record yet answers the defaults, creating nothing.
  const { place, myRecord } = engine.placeDetail(params.placeId);
  return apiRecord(myRecord ?? emptyRecord(place.id));
});

route("patch", "/me/place-records/{placeId}", ({ engine, params, body }) => {
  requireMember(engine);
  // Fields the API does not define are 400; the store checks the rest of the form.
  if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length ||
      Object.keys(body).some((field) => !RECORD_FIELDS.includes(field))) throw invalid();
  const sentReview = body.representativeReview;
  if (sentReview && (typeof sentReview !== "object" || Object.keys(sentReview).some((field) => !REVIEW_FIELDS.includes(field))))
    throw invalid();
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
    // A review the viewer may not read answers an empty list, like none at all.
    const review = engine.profileReview(profileId, params.placeId);
    return { items: review ? [apiRepresentativeReview(review)] : [], nextCursor: null };
  }
  const page = engine.friendReviews(params.placeId, text(query, "cursor"), limit(query));
  return { items: page.items.map((review) => apiRepresentativeReview(review)), nextCursor: page.nextCursor };
});

route("get", "/representative-reviews/{reviewId}", ({ engine, params }) => {
  requireMember(engine);
  const review = engine.visibleReview(params.reviewId);
  return apiRepresentativeReview(review);
});
