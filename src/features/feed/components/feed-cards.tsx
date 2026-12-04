"use client";

import type { FeedItem, ProfileRef } from "@/lib/data/types";
import { PlaceReviewCard } from "./place-review-card";
import { PostCard } from "./post-card";
import layoutStyles from "./feed-layout.module.css";

export function FeedCards({
  items,
  onAuthor,
}: {
  items: FeedItem[];
  onAuthor: (author: ProfileRef) => void;
}) {
  return (
    <div className={`feed-posts ${layoutStyles.root}`}>
      {items.map((item, index) => item.kind === "review" ? (
        <PlaceReviewCard
          entry={item.entry}
          key={`review:${item.entry.record.id}`}
          index={index}
          onAuthor={() => onAuthor(item.entry.record.author)}
        />
      ) : (
        <PostCard post={item.post} key={`post:${item.post.id}`} index={index} onAuthor={() => onAuthor(item.post.author)} />
      ))}
    </div>
  );
}
