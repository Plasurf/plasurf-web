"use client";

import { memo } from "react";
import { createPortal } from "react-dom";
import { Bookmark, Users } from "lucide-react";
import type { Place } from "@/lib/data/types";
import { TypeIcon } from "@/shared/ui/components";
import type { KakaoMapRuntime } from "../use-kakao-map";
import { useMapOverlay, useTap } from "./map-overlay";
import styles from "./map-canvas.module.css";

export type MapPlace = Pick<Place, "id" | "name" | "position" | "primaryType"> &
  Partial<Pick<Place, "address" | "lotAddress" | "region" | "photo" | "businessStatus">> & {
  effectiveIconCode?: string;
  /** Someone I follow saved it, as far as I may see (policy: 지도). */
  savedByFollowing?: boolean;
  /** I saved it (`viewer.savedByMe`). */
  savedByMe?: boolean;
};

// One pin, rendered into a Kakao CustomOverlay through a portal. Memoised:
// pins only re-render when their own props change, not when the map's parent
// re-renders (keep `onSelect` stable).
export const PlaceMarker = memo(function PlaceMarker({ runtime, place, selected, saved, iconCode, simple, dot = false, badge, onSelect }: {
  runtime: KakaoMapRuntime;
  place: MapPlace;
  selected: boolean;
  saved: boolean;
  iconCode: string;
  simple: boolean;
  /** Render as a small dot (dense, zoomed-out areas). */
  dot?: boolean;
  badge?: string;
  onSelect: (id: string) => void;
}) {
  const { latitude, longitude } = place.position;
  const container = useMapOverlay(runtime, latitude, longitude, selected ? 20 : badge ? 10 : 5);
  const tap = useTap(() => onSelect(place.id));
  const friends = !!place.savedByFollowing;
  return createPortal(
    <button
      type="button"
      className={`map-marker ${styles.marker} ${dot ? styles.dot : ""} ${selected ? "marker-selected" : ""} ${saved ? "marker-saved" : ""}`}
      aria-label={[place.name, badge, saved && "저장됨", friends && "지인 저장"].filter(Boolean).join(", ")} aria-pressed={selected}
      data-place-id={place.id}
      data-badge={badge}
      {...tap}
    >
      {badge && !dot && <span className={styles.markerBadge} aria-hidden="true">{badge}</span>}
      {dot ? <span className={styles.dotMark} aria-hidden="true">{badge && <span className={styles.dotLetter}>{badge[0]}</span>}</span> : <span className="marker-icon">
        <TypeIcon type={iconCode} size={18} />
        {saved && <Bookmark className="marker-bookmark" size={10} fill="currentColor" />}
      </span>}
      {friends && !dot && <span className={styles.friendMark} aria-hidden="true"><Users size={9} strokeWidth={2.5} /></span>}
      {!simple && <span className={`marker-name ${styles.markerName}`}>{place.name}</span>}
    </button>,
    container,
  );
});
