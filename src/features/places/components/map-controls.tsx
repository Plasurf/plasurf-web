"use client";

import { LocateFixed, Minus, Plus, Scan } from "lucide-react";
import { MAX_MAP_LEVEL, MIN_MAP_LEVEL, type KakaoMapRuntime } from "../use-kakao-map";
import type { CurrentLocation } from "./map-canvas";
import styles from "./map-canvas.module.css";

/** Zoom, the current location and "show all places", over the map. */
export function MapControls({ runtime, level, currentLocation, onCenterOnLocation, onFitPlaces }: {
  runtime: KakaoMapRuntime;
  level: number;
  currentLocation?: CurrentLocation;
  onCenterOnLocation: () => void;
  /** Shown when there are places to fit, or always without a current location. */
  onFitPlaces?: () => void;
}) {
  return (
    <div className={`map-controls ${styles.controls} ${currentLocation ? styles.locationControls : ""}`}>
      <button type="button" aria-label="지도 확대" disabled={level <= MIN_MAP_LEVEL} onClick={() => runtime.map.setLevel(runtime.map.getLevel() - 1)}><Plus size={19} /></button>
      <button type="button" aria-label="지도 축소" disabled={level >= MAX_MAP_LEVEL} onClick={() => runtime.map.setLevel(runtime.map.getLevel() + 1)}><Minus size={19} /></button>
      {currentLocation && (
        <button
          type="button"
          aria-label="현재 위치로 이동"
          title="현재 위치로 이동"
          disabled={currentLocation.locating}
          onClick={() => {
            onCenterOnLocation();
            currentLocation.onLocate();
          }}
        >
          <LocateFixed size={19} />
        </button>
      )}
      {onFitPlaces && (
        <button type="button" aria-label="장소 전체 보기" title="장소 전체 보기" onClick={onFitPlaces}>
          {currentLocation ? <Scan size={19} /> : <LocateFixed size={19} />}
        </button>
      )}
    </div>
  );
}
