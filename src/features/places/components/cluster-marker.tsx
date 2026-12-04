"use client";

import { memo } from "react";
import { createPortal } from "react-dom";
import type { KakaoMapRuntime } from "../use-kakao-map";
import { useMapOverlay, useTap } from "./map-overlay";
import type { MapPlace } from "./place-marker";
import styles from "./map-canvas.module.css";

/**
 * Places whose pins overlap at this zoom level: a circle with the number of
 * places. Tapping it opens the list of those places (ClusterPlacesDialog).
 */
export const ClusterMarker = memo(function ClusterMarker({ runtime, places, onOpen }: {
  runtime: KakaoMapRuntime;
  places: MapPlace[];
  onOpen: (ids: string[]) => void;
}) {
  // Centred on the places it holds.
  const latitude = places.reduce((sum, place) => sum + place.position.latitude, 0) / places.length;
  const longitude = places.reduce((sum, place) => sum + place.position.longitude, 0) / places.length;
  const container = useMapOverlay(runtime, latitude, longitude, 8);
  const tap = useTap(() => onOpen(places.map(({ id }) => id)));
  const count = places.length;
  const size = count >= 50 ? styles.clusterLarge : count >= 10 ? styles.clusterMedium : "";
  return createPortal(
    <div className={styles.cluster}>
      <button
        type="button"
        className={`${styles.clusterCount} ${size}`}
        aria-label={`가까운 장소 ${count}곳`}
        aria-haspopup="dialog"
        {...tap}
      >
        {count}
      </button>
    </div>,
    container,
  );
});
