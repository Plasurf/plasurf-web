"use client";

import { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark } from "lucide-react";
import type { Place } from "@/lib/data/types";
import type { KakaoOverlay } from "@/lib/kakao-maps";
import { TypeIcon } from "@/shared/ui/components";
import type { KakaoMapRuntime } from "../use-kakao-map";
import styles from "./map-canvas.module.css";

// A press that moves further than this is a map drag, not a pin tap.
const TAP_SLOP = 8;

export type MapPlace = Pick<Place, "id" | "name" | "position" | "primaryType"> & {
  effectiveIconCode?: string;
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
  const [container, setContainer] = useState<HTMLDivElement>();
  const overlay = useRef<KakaoOverlay | null>(null);
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const tapped = useRef(false);
  const { latitude, longitude } = place.position;
  useEffect(() => {
    const content = document.createElement("div");
    content.className = styles.overlay;
    const marker = new runtime.maps.CustomOverlay({
      map: runtime.map, content,
      position: new runtime.maps.LatLng(latitude, longitude),
      // Not "clickable": the map must still receive a drag that starts on a
      // pin (dense areas are mostly pins under a finger). Taps are detected
      // below from pointer movement instead.
      clickable: false, xAnchor: 0.5, yAnchor: 0.5, zIndex: 5,
    });
    overlay.current = marker;
    setContainer(content);
    return () => { marker.setMap(null); overlay.current = null; };
  }, [runtime, latitude, longitude]);
  useEffect(() => { overlay.current?.setZIndex(selected ? 20 : badge ? 10 : 5); }, [selected, badge, container]);
  if (!container) return null;
  return createPortal(
    <button
      type="button"
      className={`map-marker ${styles.marker} ${dot ? styles.dot : ""} ${selected ? "marker-selected" : ""} ${saved ? "marker-saved" : ""}`}
      aria-label={[place.name, badge, saved && "저장됨"].filter(Boolean).join(", ")} aria-pressed={selected}
      data-place-id={place.id}
      data-badge={badge}
      onPointerDown={(event) => { press.current = { id: event.pointerId, x: event.clientX, y: event.clientY }; }}
      onPointerCancel={() => { press.current = null; }}
      onPointerUp={(event) => {
        const start = press.current;
        press.current = null;
        if (!start || start.id !== event.pointerId) return;
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) return;
        event.stopPropagation();
        tapped.current = event.pointerType === "touch";
        onSelect(place.id);
      }}
      // A touch tap selects on release; the browser's follow-up click would
      // land on whatever the selection just rendered under the finger (the
      // preview card's links). Cancel it.
      onTouchEnd={(event) => {
        if (!tapped.current) return;
        tapped.current = false;
        event.preventDefault();
      }}
      // Pointer taps are handled above; this keeps Enter/Space working.
      onClick={(event) => { event.stopPropagation(); if (event.detail === 0) onSelect(place.id); }}
    >
      {badge && !dot && <span className={styles.markerBadge} aria-hidden="true">{badge}</span>}
      {dot ? <span className={styles.dotMark} aria-hidden="true">{badge && <span className={styles.dotLetter}>{badge[0]}</span>}</span> : <span className="marker-icon">
        <TypeIcon type={iconCode} size={18} />
        {saved && <Bookmark className="marker-bookmark" size={10} fill="currentColor" />}
      </span>}
      {!simple && <span className={`marker-name ${styles.markerName}`}>{place.name}</span>}
    </button>,
    container,
  );
});
