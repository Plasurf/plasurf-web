"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, Star } from "lucide-react";
import type { Post, ProfileRef } from "@/lib/data/types";
import { Avatar } from "@/shared/ui/components";
import { formatMonthDay } from "@/shared/ui/format";
import { routes } from "@/shared/routes";
import layoutStyles from "./feed-layout.module.css";

// Pieces shared by the post and review cards in a feed.

/** Longer text is cut here with 더 보기. */
const PREVIEW_LENGTH = 95;

export function FeedAuthor({ author, date, edited = false, review = false, index, onAuthor }: {
  author: ProfileRef;
  date: string;
  edited?: boolean;
  review?: boolean;
  index: number;
  onAuthor: () => void;
}) {
  return (
    <button type="button" className="feed-card-author" onClick={onAuthor}>
      <span className="feed-author-ring">
        <Avatar name={author.nickname ?? author.username} photo={author.photo} index={index} />
      </span>
      <span>
        <strong>{author.username}</strong>
        <span className={layoutStyles.entryMeta}>
          <time className="feed-card-date" dateTime={date}>{formatMonthDay(date)}</time>
          {edited && <span className={layoutStyles.editedMark}><span aria-hidden="true">·</span>수정됨</span>}
          {review && (
            <span className={layoutStyles.reviewMark} title="장소 리뷰" aria-hidden="true">
              <Star size={12} strokeWidth={1.5} />
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

export function FeedPlaceLink({ place }: { place: Post["place"] }) {
  return (
    <Link className="feed-card-place" href={routes.place(place.id)} aria-label={`${place.name} 장소 정보 보기`} title={place.name}>
      <MapPin size={15} />
      <span>{place.name}</span>
    </Link>
  );
}

export function FeedText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  // Counted in code points like every text limit, so an emoji isn't cut in half.
  const characters = Array.from(text);
  const collapsed = !expanded && characters.length >= PREVIEW_LENGTH;
  return (
    <p className="feed-card-text">
      {collapsed ? `${characters.slice(0, PREVIEW_LENGTH).join("")}…` : text}
      {collapsed && <button type="button" className="feed-card-more" onClick={() => setExpanded(true)}>더 보기</button>}
    </p>
  );
}
