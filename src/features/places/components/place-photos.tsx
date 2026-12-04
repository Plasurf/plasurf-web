"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PlaceInfo } from "@/lib/data/types";
import { PlaceImage } from "@/shared/ui/place-image";
import styles from "./place-photos.module.css";

/** A place's public photos in the operator's order; arrows when there are several. */
export function PlacePhotos({ place }: { place: Pick<PlaceInfo, "name" | "photos"> }) {
  const [index, setIndex] = useState(0);
  const count = place.photos.length;
  const photo = place.photos[index];
  return (
    <div className={`place-cover ${styles.root}`}>
      <PlaceImage src={photo?.url} alt={count > 1 ? `${place.name} 사진 ${index + 1}` : `${place.name} 공간 예시`} />
      {count > 1 && (
        <>
          <button type="button" className={`${styles.arrow} ${styles.previous}`} aria-label="이전 사진" onClick={() => setIndex((index + count - 1) % count)}>
            <ChevronLeft size={19} />
          </button>
          <button type="button" className={`${styles.arrow} ${styles.next}`} aria-label="다음 사진" onClick={() => setIndex((index + 1) % count)}>
            <ChevronRight size={19} />
          </button>
          <span className={styles.count} aria-live="polite">{index + 1} / {count}</span>
        </>
      )}
    </div>
  );
}
