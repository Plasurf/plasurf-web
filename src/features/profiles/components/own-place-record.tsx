"use client";
import { routes } from "@/shared/routes";
import { typeAndAddress } from "@/features/places/location";

import type { MyPlaceEntry } from "@/lib/data/types";
import { useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Flag, LockKeyhole, Star } from "lucide-react";
import { useMyPlaceRecord } from "@/features/places/my-records";
import type { MediaRef, PlaceRecord } from "@/lib/data/types";
import { Modal } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { RestrictedBadge } from "@/shared/ui/restriction";
import styles from "./own-place-record.module.css";
import { formatDate } from "@/shared/ui/format";

export function OwnPlaceRecord({
  entry,
  onClose,
}: {
  entry: MyPlaceEntry;
  onClose: () => void;
}) {
  const current = useMyPlaceRecord(entry.place.id);
  const { place } = entry;
  const record = current.record ?? entry.record;
  const review = record.representativeRecord;
  const placeHref = routes.place(place.id);

  return (
    <Modal title="내 기록" onClose={onClose}>
      <div className={styles.summary}>
        <RecordCover place={place} photos={review?.photos ?? []} />
        <h3>
          <Link href={placeHref} onClick={onClose}>
            {place.name}
          </Link>
        </h3>
        <p>{typeAndAddress(place.primaryType.name, place.address)}</p>
      </div>
      {review && (
        <section className={styles.review} aria-label="내 리뷰">
          <div className={styles.reviewHeading}>
            <h3>내 리뷰</h3>
            <div className={styles.reviewMeta}>
              {review.restricted && <RestrictedBadge />}
              {review.rating !== null && (
                <span className={styles.rating} aria-label={`별점 ${review.rating}점`}>
                  <Star size={13} fill="currentColor" aria-hidden="true" />
                  {review.rating.toFixed(1)}
                </span>
              )}
              <time dateTime={review.updatedAt}>
                {formatDate(review.updatedAt)}
              </time>
            </div>
          </div>
          {review.review && <p className={styles.reviewText}>{review.review}</p>}
        </section>
      )}
      <PrivateRecordDetails record={record} />
      {!review && !record.memo && !record.visitStatus && (
        <p className={styles.empty}>아직 남긴 기록이 없어요.</p>
      )}
      <div className="modal-actions">
        <Link className="button secondary" href={placeHref} onClick={onClose}>
          장소 정보 보기
        </Link>
        <Link className="button" href={routes.placeReview(place.id)} onClick={onClose}>
          {review ? "리뷰 수정" : "리뷰 쓰기"}
        </Link>
      </div>
    </Modal>
  );
}

function RecordCover({ place, photos }: {
  place: MyPlaceEntry["place"];
  photos: MediaRef[];
}) {
  const [selected, setSelected] = useState(0);
  const index = Math.min(selected, Math.max(0, photos.length - 1));
  const photo = photos[index];
  return (
    <div className={styles.cover}>
      <PlaceImage
        src={photo?.url}
        fallbackSrc={place.photo?.url}
        className={photo ? styles.reviewPhoto : undefined}
        alt={photo ? `${place.name} 리뷰 사진 ${index + 1}` : place.name}
      />
      {photos.length > 1 && (
        <>
          <button
            type="button"
            className={`${styles.photoControl} ${styles.previous}`}
            aria-label="이전 사진"
            onClick={() => setSelected((index - 1 + photos.length) % photos.length)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className={`${styles.photoControl} ${styles.next}`}
            aria-label="다음 사진"
            onClick={() => setSelected((index + 1) % photos.length)}
          >
            <ChevronRight size={20} />
          </button>
          <span className={styles.photoCount} aria-live="polite">
            {index + 1} / {photos.length}
          </span>
        </>
      )}
    </div>
  );
}

function PrivateRecordDetails({ record }: { record: PlaceRecord }) {
  if (!record.memo && !record.visitStatus) return null;
  return (
    <div className={styles.details}>
      {record.visitStatus && (
        <span className={styles.visit}>
          {record.visitStatus === "visited" ? <Check size={14} /> : <Flag size={14} />}
          {record.visitStatus === "visited" ? "다녀왔어요" : "가고 싶어요"}
        </span>
      )}
      {record.memo && (
        <section className={styles.memo} aria-label="나만의 메모">
          <h3><LockKeyhole size={13} />나만의 메모</h3>
          <p>{record.memo}</p>
        </section>
      )}
    </div>
  );
}
