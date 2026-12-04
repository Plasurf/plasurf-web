"use client";
import type { Ref } from "react";
import { ChevronRight, Star } from "lucide-react";
import type { OwnReview } from "@/lib/data/types";
import { formatDate } from "@/shared/ui/format";
import { RestrictedBadge } from "@/shared/ui/restriction";

/** 내 리뷰: a short summary on the place page that opens the whole review. */
export function MyReviewSummary({ review, buttonRef, onOpen }: {
  review: OwnReview;
  buttonRef?: Ref<HTMLButtonElement>;
  onOpen: () => void;
}) {
  return (
    <div className="place-personal-content">
      <button
        type="button"
        ref={buttonRef}
        id="my-review"
        className="place-review-summary"
        aria-label="내 리뷰 전체 보기"
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <span className="place-review-summary-body">
          <span className="place-review-summary-heading">
            <strong>내 리뷰</strong>
            <span>{formatDate(review.updatedAt)}</span>
            {review.restricted && <RestrictedBadge />}
            {review.rating !== null && (
              <span className="place-review-summary-score">
                <Star size={13} fill="currentColor" />
                {review.rating.toFixed(1)}
              </span>
            )}
          </span>
          {review.review ? (
            <span className="place-review-excerpt">{review.review}</span>
          ) : review.photos.length ? (
            <span className="place-review-excerpt muted">사진 {review.photos.length}장</span>
          ) : null}
        </span>
        {review.photos[0] && (
          <span className="place-review-summary-photo">
            <img src={review.photos[0].url} alt="" />
            {review.photos.length > 1 && <span>+{review.photos.length - 1}</span>}
          </span>
        )}
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
