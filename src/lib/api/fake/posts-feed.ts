import { DataError } from "../../data/errors";
import { invalid, limit, number, requireMember, text } from "./params";
import { route, withStatus } from "./router";

// Posts, feeds and discovery (member.yaml → member/posts-and-feeds.yaml).

route("get", "/discovery/places", ({ engine, query }) => {
  return engine.recommendedPlaces(text(query, "cursor"), limit(query));
});

route("get", "/discovery/map-highlights", ({ engine, query }) => {
  const bounds = {
    south: number(query, "south", { required: true })!,
    west: number(query, "west", { required: true })!,
    north: number(query, "north", { required: true })!,
    east: number(query, "east", { required: true })!,
  };
  if (bounds.south > bounds.north || bounds.west > bounds.east) throw invalid("지도 영역을 확인해 주세요.");
  return engine.placeHighlights(undefined, bounds);
});

route("get", "/places/{placeId}/posts", ({ engine, params, query }) => {
  requireMember(engine);
  return engine.placePosts(params.placeId, text(query, "cursor"), limit(query));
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
  return created ? post : withStatus(200, post);
}, { status: 201 });

route("get", "/posts/{postId}", ({ engine, params }) => {
  requireMember(engine);
  return engine.getPost(params.postId);
});

route("patch", "/posts/{postId}", ({ engine, params, body }) => {
  requireMember(engine);
  if (!body || typeof body !== "object") throw invalid();
  return engine.updatePost(params.postId, {
    ...("text" in body ? { text: body.text ?? "" } : {}),
    ...("photoIds" in body ? { photoIds: body.photoIds } : {}),
  });
});

route("delete", "/posts/{postId}", ({ engine, params }) => {
  requireMember(engine);
  engine.deletePost(params.postId);
});

route("get", "/feed/home", ({ engine, query }) => {
  requireMember(engine);
  return engine.homeFeed(text(query, "cursor"), limit(query));
});

route("get", "/feed/following-reviews", ({ engine, query }) => {
  requireMember(engine);
  const reviews = engine.feedReviews();
  const offset = Number(text(query, "cursor") ?? 0);
  const size = limit(query);
  if (!Number.isSafeInteger(offset) || offset < 0)
    throw new DataError("INVALID_CURSOR", "목록을 다시 불러와 주세요.", "invalid");
  return {
    items: reviews.slice(offset, offset + size),
    nextCursor: offset + size < reviews.length ? String(offset + size) : null,
  };
});
