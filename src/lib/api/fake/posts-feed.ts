import { DataError } from "../../data/errors";
import type { FeedItem, Post } from "../../data/types";
import type { ApiSchemas } from "../client";
import { accessPaths, apiMedia } from "./media";
import { apiPlaceSummary, apiProfileRef, apiRepresentativeReview, reviewVersionFor } from "./convert";
import { invalid, limit, number, requireMember, text } from "./params";
import { route, withStatus } from "./router";
import type { MockEngine } from "../../mock/engine";

// Posts, feeds and discovery (member.yaml → member/posts-and-feeds.yaml).

function apiPost(engine: MockEngine, post: Post): ApiSchemas["Post"] {
  return {
    id: post.id,
    place: apiPlaceSummary(engine.placeCard(post.place.id)),
    author: apiProfileRef(post.author),
    text: post.text || null,
    photos: post.photos.map((photo) => apiMedia(photo, accessPaths.postPhoto(post.id, photo.id))),
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    version: post.version,
  };
}

function apiFeedItem(engine: MockEngine, item: FeedItem): ApiSchemas["FeedItem"] {
  if (item.kind === "post") return { kind: "post", post: apiPost(engine, item.post) };
  return { kind: "review", place: apiPlaceSummary(item.entry.place), review: apiRepresentativeReview(item.entry.record, reviewVersionFor(engine, item.entry.record.id)) };
}

route("get", "/discovery/places", ({ engine, query }) => {
  const page = engine.recommendedPlaces(text(query, "cursor"), limit(query));
  return { items: page.items.map(apiPlaceSummary), nextCursor: page.nextCursor };
});

route("get", "/discovery/map-highlights", ({ engine, query }) => {
  const bounds = {
    south: number(query, "south", { required: true })!,
    west: number(query, "west", { required: true })!,
    north: number(query, "north", { required: true })!,
    east: number(query, "east", { required: true })!,
  };
  if (bounds.south > bounds.north || bounds.west > bounds.east) throw invalid("지도 영역을 확인해 주세요.");
  const result = engine.placeHighlights(undefined, bounds);
  return {
    items: result.items.map((item): ApiSchemas["MapHighlight"] => {
      const place = apiPlaceSummary(item.place);
      switch (item.kind) {
        case "new":
          return { kind: "new", place, reviewId: item.reviewId, reviewCreatedAt: item.reviewCreatedAt };
        case "opened":
          return { kind: "open", place, openedOn: item.openedOn };
        case "trending":
          return { kind: "hot", place, weeklySaves: item.weeklySaves };
      }
    }),
    truncated: result.truncated,
  };
});

route("get", "/places/{placeId}/posts", ({ engine, params, query }) => {
  requireMember(engine);
  const page = engine.placePosts(params.placeId, text(query, "cursor"), limit(query));
  return { items: page.items.map((post) => apiPost(engine, post)), nextCursor: page.nextCursor };
});

// A new post is 201; the same attempt sent again answers 200 with the post it made.
route("post", "/places/{placeId}/posts", ({ engine, params, body, headers }) => {
  requireMember(engine);
  const attemptKey = headers.get("Idempotency-Key");
  if (!attemptKey) throw invalid("작성 키가 필요해요.");
  if (!body || typeof body !== "object") throw invalid();
  const { post, created } = engine.createPost({
    placeId: params.placeId, text: body.text ?? "", photoIds: body.photoIds ?? [], attemptKey,
  });
  return created ? apiPost(engine, post) : withStatus(200, apiPost(engine, post));
}, { status: 201 });

route("get", "/posts/{postId}", ({ engine, params }) => {
  requireMember(engine);
  return apiPost(engine, engine.getPost(params.postId));
});

route("patch", "/posts/{postId}", ({ engine, params, body }) => {
  requireMember(engine);
  if (!body || typeof body !== "object") throw invalid();
  return apiPost(engine, engine.updatePost(params.postId, {
    ...("text" in body ? { text: body.text ?? "" } : {}),
    ...("photoIds" in body ? { photoIds: body.photoIds } : {}),
  }));
});

route("delete", "/posts/{postId}", ({ engine, params }) => {
  requireMember(engine);
  engine.deletePost(params.postId);
});

route("get", "/feed/home", ({ engine, query }) => {
  requireMember(engine);
  const page = engine.homeFeed(text(query, "cursor"), limit(query));
  return { items: page.items.map((item) => apiFeedItem(engine, item)), nextCursor: page.nextCursor };
});

route("get", "/feed/following-reviews", ({ engine, query }) => {
  requireMember(engine);
  const reviews = engine.feedReviews();
  const offset = Number(text(query, "cursor") ?? 0);
  const size = limit(query);
  if (!Number.isSafeInteger(offset) || offset < 0)
    throw new DataError("INVALID_CURSOR", "목록을 다시 불러와 주세요.", "invalid");
  return {
    items: reviews.slice(offset, offset + size).map(({ place, record }) => ({ place: apiPlaceSummary(place), review: apiRepresentativeReview(record, reviewVersionFor(engine, record.id)) })),
    nextCursor: offset + size < reviews.length ? String(offset + size) : null,
  };
});
