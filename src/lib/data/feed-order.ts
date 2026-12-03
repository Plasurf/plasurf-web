import type { FeedItem } from "./types";

const time = (item: FeedItem) => Date.parse(item.kind === "review" ? item.entry.record.updatedAt : item.post.createdAt);
const id = (item: FeedItem) => (item.kind === "review" ? item.entry.record.id : item.post.id);

/**
 * Home feed order (policy: 홈 피드): newest first — posts by creation,
 * reviews by their last content change; on a tie posts first; within a
 * kind, the higher id first.
 */
export function compareFeedItems(a: FeedItem, b: FeedItem) {
  return time(b) - time(a) ||
    Number(b.kind === "post") - Number(a.kind === "post") ||
    id(b).localeCompare(id(a));
}
