import test from "node:test";
import assert from "node:assert/strict";
import {
  clearReviewDraft,
  readReviewDraft,
  saveReviewDraft,
} from "../src/features/reviews/review-draft";

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

test("review drafts keep cleared ratings, line breaks and text independently for each profile and place", () => {
  const store = storage();
  saveReviewDraft(store, "profile-a", "p1", {
    rating: null,
    review: "처음 남긴 이야기\n두 번째 줄",
  });
  saveReviewDraft(store, "profile-a", "p2", {
    rating: 4.5,
    review: "다른 장소",
  });
  saveReviewDraft(store, "profile-b", "p1", {
    rating: 3,
    review: "다른 사람의 글",
  });
  const draft = readReviewDraft(store, "profile-a", "p1");
  assert.equal(draft?.rating, null);
  assert.equal(draft?.review, "처음 남긴 이야기\n두 번째 줄");
  assert.equal(readReviewDraft(store, "profile-a", "p2")?.rating, 4.5);
  assert.equal(
    readReviewDraft(store, "profile-b", "p1")?.review,
    "다른 사람의 글",
  );
  clearReviewDraft(store, "profile-a", "p1");
  assert.equal(readReviewDraft(store, "profile-a", "p1"), null);
  assert.ok(readReviewDraft(store, "profile-b", "p1"));
  assert.ok(readReviewDraft(store, "profile-a", "p2"));
});

test("invalid or damaged draft data is not restored into the editor", () => {
  const store = storage();
  const key = "plasurf.review-draft.v1:a:p1";
  store.setItem(key, "broken json");
  assert.equal(readReviewDraft(store, "a", "p1"), null);
  for (const rating of [0.5, 4.2, 6, "5"]) {
    store.setItem(
      key,
      JSON.stringify({
        rating,
        review: "text",
        updatedAt: new Date().toISOString(),
      }),
    );
    assert.equal(readReviewDraft(store, "a", "p1"), null);
  }
});

test("a long draft is kept: over the limit, or many emoji (two UTF-16 units each)", () => {
  const store = storage();
  const key = "plasurf.review-draft.v1:a:p1";
  for (const review of ["x".repeat(2001), "🌊".repeat(1500)]) {
    store.setItem(key, JSON.stringify({ rating: 4, review, updatedAt: new Date().toISOString() }));
    assert.equal(readReviewDraft(store, "a", "p1")?.review, review);
  }
});

test("post drafts restore photo selection and preserve an explicitly cleared photo list", () => {
  const store = storage();
  const photos = [
    { id: "photo-a", url: "/images/cafe-1.jpg" },
    { id: "photo-b", url: "/images/books.jpg" },
  ];
  saveReviewDraft(store, "a", "p1", {
    rating: null,
    review: "사진과 함께",
    photos,
  });
  assert.deepEqual(readReviewDraft(store, "a", "p1")?.photos, photos);
  saveReviewDraft(store, "a", "p1", {
    rating: null,
    review: "사진을 모두 뺀 글",
    photos: [],
  });
  assert.deepEqual(readReviewDraft(store, "a", "p1")?.photos, []);
  for (const invalid of [
    [{ id: "unsafe", url: "javascript:alert(1)" }],
    [photos[0], photos[0]],
    Array.from({ length: 11 }, (_, i) => ({
      id: `photo-${i}`,
      url: "/images/books.jpg",
    })),
  ]) {
    store.setItem(
      "plasurf.review-draft.v1:a:p1",
      JSON.stringify({
        rating: null,
        review: "text",
        photos: invalid,
        updatedAt: new Date().toISOString(),
      }),
    );
    assert.equal(readReviewDraft(store, "a", "p1"), null);
  }
});
