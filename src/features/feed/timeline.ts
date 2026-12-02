import type { Post, ReviewFeedEntry } from "@/lib/api/types";

export type FeedItem =
  | { kind: "review"; entry: ReviewFeedEntry }
  | { kind: "post"; post: Post };

function timestamp(item: FeedItem) {
  return Date.parse(item.kind === "review" ? item.entry.record.updatedAt : item.post.createdAt);
}

export function buildHomeTimeline(reviews: ReviewFeedEntry[], posts: Post[]) {
  return [
    ...reviews.map<FeedItem>((entry) => ({ kind: "review", entry })),
    ...posts.map<FeedItem>((post) => ({ kind: "post", post })),
  ].sort((a, b) => timestamp(b) - timestamp(a));
}
