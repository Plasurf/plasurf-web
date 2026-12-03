"use client";
import type { ProfileView } from "@/lib/data/types";
import layoutStyles from "./../../places/components/place-detail.module.css";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, MapPin, PenLine, ShieldAlert, Star, Trash2 } from "lucide-react";
import type { OwnReview, Review } from "@/lib/data/types";
import { Avatar, Modal } from "@/shared/ui/components";
import { RestrictionNote } from "@/shared/ui/restriction";

export function ReviewViewer({
  review,
  profile,
  placeName,
  placeHref,
  editHref,
  onClose,
  onDelete,
  onReport,
  title,
  children,
}: {
  review: OwnReview | Review;
  profile: ProfileView | null;
  placeName: string;
  placeHref?: string;
  editHref?: string;
  onClose: () => void;
  onDelete?: () => void;
  /** Someone else's review: offer to report it. */
  onReport?: () => void;
  title?: string;
  children?: ReactNode;
}) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const photo = review.photos[photoIndex];
  return (
    <Modal
      title={
        title ??
        (editHref
          ? "내 리뷰 전체 보기"
          : `${profile?.nickname ?? profile?.username ?? "회원"}님의 기록`)
      }
      onClose={onClose}
      wide
      className={`${layoutStyles.root} review-viewer-modal ${photo ? "has-photos" : ""}`}
    >
      <div className="review-viewer-layout">
        {photo && (
          <div className="review-viewer-media">
            <img src={photo.url} alt={`리뷰 사진 ${photoIndex + 1}`} />
            {review.photos.length > 1 && (
              <>
                <button
                  type="button"
                  className="review-viewer-prev"
                  aria-label="이전 사진"
                  onClick={() =>
                    setPhotoIndex(
                      (photoIndex - 1 + review.photos.length) %
                      review.photos.length,
                    )
                  }
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  className="review-viewer-next"
                  aria-label="다음 사진"
                  onClick={() =>
                    setPhotoIndex((photoIndex + 1) % review.photos.length)
                  }
                >
                  <ChevronRight size={22} />
                </button>
                <span className="review-viewer-photo-count">
                  {photoIndex + 1} / {review.photos.length}
                </span>
              </>
            )}
          </div>
        )}
        <div className="review-viewer-content">
          <header className="review-viewer-author">
            <Avatar name={profile?.nickname ?? profile?.username ?? "나"} photo={profile?.photo} />
            <div>
              <strong>{profile?.username ?? "내 리뷰"}</strong>
              <span>
                {new Date(review.updatedAt).toLocaleDateString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}
              </span>
            </div>
          </header>
          <p className="review-viewer-place">
            <MapPin size={15} />
            {placeHref ? (
              <Link href={placeHref} onClick={onClose}>
                {placeName}
              </Link>
            ) : (
              placeName
            )}
          </p>
          {review.rating !== null && (
            <span className="review-viewer-score">
              <Star size={15} fill="currentColor" />
              {review.rating.toFixed(1)}
            </span>
          )}
          {review.review && (
            <p className="review-viewer-copy">{review.review}</p>
          )}
          {editHref && "restricted" in review && review.restricted && <RestrictionNote target="review" />}
          {children}
          {onReport && (
            <footer className="review-viewer-actions">
              <button type="button" onClick={onReport}>
                <ShieldAlert size={16} />
                리뷰 신고
              </button>
            </footer>
          )}
          {editHref && onDelete && (
            <footer className="review-viewer-actions">
              <Link href={editHref} onClick={onClose}>
                <PenLine size={16} />
                수정
              </Link>
              <button type="button" onClick={onDelete}>
                <Trash2 size={16} />
                삭제
              </button>
            </footer>
          )}
        </div>
      </div>
    </Modal>
  );
}
