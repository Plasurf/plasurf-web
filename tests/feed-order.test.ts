import test from "node:test";
import assert from "node:assert/strict";
import { compareFeedItems } from "../src/lib/data/feed-order";
import type { FeedItem, Place } from "../src/lib/data/types";

const author = { id: "friend-1", username: "jiyoon.zip", nickname: "지윤", photo: null };
const place = { id: "p1", name: "오후의 여백", address: "서울", lotAddress: null, region: null };
const listed = { ...place, position: { latitude: 37.5464, longitude: 127.0434 }, primaryType: { code: "cafe", name: "카페·디저트", iconCode: "coffee" },
  businessStatus: "operating", photo: null, savedByMe: false, savedByFollowing: true, savedMemberCount: 128, visitStatus: null } satisfies Place;
const post = (id: string, createdAt: string): FeedItem =>
  ({ kind: "post", post: { id, author, place, text: id, photos: [], createdAt, updatedAt: createdAt, version: "1" } });
const review = (id: string, updatedAt: string): FeedItem =>
  ({ kind: "review", entry: { place: listed, record: { id, placeId: "p1", author, rating: 4.5, review: "리뷰", photos: [], updatedAt, writtenAt: updatedAt, version: "1" } } });

test("the home feed is newest first, posts before reviews at the same time, then higher ids (policy: 홈 피드)", () => {
  const same = "2026-12-01T10:00:00Z";
  const items = [
    review("r-a", same),
    post("post-a", same),
    review("r-b", same),
    post("post-b", same),
    review("r-newer", "2026-12-02T09:00:00Z"),
    post("post-older", "2026-11-30T09:00:00Z"),
  ].sort(compareFeedItems);
  assert.deepEqual(
    items.map((item) => (item.kind === "post" ? item.post.id : item.entry.record.id)),
    ["r-newer", "post-b", "post-a", "r-b", "r-a", "post-older"],
  );
});
