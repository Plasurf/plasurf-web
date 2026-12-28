"use client";
import { routes } from "@/shared/routes";
import { placeAddressLine, typeAndAddress } from "@/features/places/location";
import { BusinessStatusBadge } from "@/features/places/components/business-status";
import { SaveButton } from "@/features/places/components/save-button";

import Link from "next/link";
import { Check, Flag, LockKeyhole, Star } from "lucide-react";
import type { OwnReview, Place, PlaceRecord, Review } from "@/lib/data/types";
import { TypeIcon } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import styles from "./profile-place-card.module.css";
import { formatMonthDay } from "@/shared/ui/format";

export function ProfilePlaceCard({
  place,
  iconCode,
  review,
  privateRecord,
  loading = false,
  onRetry,
  onOpen,
  openLabel,
}: {
  place: Pick<Place, "id" | "name" | "address" | "lotAddress" | "region" | "photo" | "primaryType"> & { businessStatus?: Place["businessStatus"] };
  iconCode?: string | null;
  review?:
  | OwnReview
  | Review
  | null;
  privateRecord?: Pick<PlaceRecord, "memo" | "visitStatus">;
  loading?: boolean;
  onRetry?: () => void;
  onOpen?: () => void;
  openLabel?: string;
}) {
  const text = review?.review?.trim();
  const memo = !text ? privateRecord?.memo?.trim() : undefined;
  const visit = privateRecord?.visitStatus;
  const photo = (
    <PlaceImage
      src={review?.photos[0]?.url}
      fallbackSrc={place.photo?.url}
      alt={`${place.name} 공간 예시`}
      className="place-photo"
      loading="lazy"
    />
  );

  return (
    <article className={`place-card ${styles.card}`} aria-label={place.name}>
      <div className={`place-photo-wrap ${styles.photoWrap}`}>
        {onOpen ? (
          <button
            type="button"
            className="place-photo-link"
            aria-label={openLabel ?? `${place.name} 기록 보기`}
            onClick={onOpen}
          >
            {photo}
          </button>
        ) : (
          <Link
            href={routes.place(place.id)}
            className="place-photo-link"
            aria-label={`${place.name} 상세 보기`}
          >
            {photo}
          </Link>
        )}
      </div>
      <div className={`place-card-body ${styles.body}`}>
        <div className={styles.placeInfo}>
          <Link
            href={routes.place(place.id)}
            className={styles.heading}
            title={place.name}
          >
            <TypeIcon type={iconCode ?? place.primaryType.iconCode} size={16} />
            <span>{place.name}</span>
            {place.businessStatus && <BusinessStatusBadge status={place.businessStatus} onPhoto />}
          </Link>
          <p
            className={styles.location}
            title={typeAndAddress(place.primaryType.name, place)}
          >
            <span>{place.primaryType.name}</span>
            {placeAddressLine(place) && (
              <>
                <span aria-hidden="true"> · </span>
                {placeAddressLine(place)}
              </>
            )}
          </p>
        </div>
        <div className={styles.record}>
          {text ? (
            <p className={styles.excerpt}>{text}</p>
          ) : memo ? (
            <p className={`${styles.excerpt} ${styles.memo}`}>
              <LockKeyhole size={12} aria-label="나만의 메모" />
              {memo}
            </p>
          ) : visit ? (
            <span className={styles.visit}>
              {visit === "visited" ? <Check size={13} /> : <Flag size={13} />}
              {visit === "visited" ? "다녀왔어요" : "가고 싶어요"}
            </span>
          ) : null}
          {review && (
            <div className={styles.meta}>
              {review.rating != null && (
                <span className={styles.rating} aria-label={`별점 ${review.rating}점`}>
                  <Star size={12} fill="currentColor" aria-hidden="true" />
                  {review.rating.toFixed(1)}
                </span>
              )}
              <time dateTime={review.updatedAt}>
                {formatMonthDay(review.updatedAt)}
              </time>
            </div>
          )}
          {loading && <span className={styles.loading} aria-label="기록 불러오는 중" />}
          {onRetry && (
            <button type="button" className={styles.retry} onClick={onRetry}>
              기록 다시 불러오기
            </button>
          )}
        </div>
      </div>
      <SaveButton id={place.id} className={styles.save} />
    </article>
  );
}
