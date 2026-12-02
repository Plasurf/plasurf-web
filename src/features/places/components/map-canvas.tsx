"use client";
import { useMyRecordIndex } from "@/features/places/hooks";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, LocateFixed, Minus, Plus, Scan } from "lucide-react";
import type { Place } from "@/lib/api/types";
import type { KakaoOverlay } from "@/lib/kakao-maps";
import { TypeIcon } from "@/shared/ui/components";
import { DEFAULT_MAP_LEVEL, MAX_MAP_LEVEL, MIN_MAP_LEVEL, useKakaoMap, type KakaoMapRuntime } from "../use-kakao-map";
import styles from "./map-canvas.module.css";

type MapPlace = Pick<Place, "id" | "name" | "position" | "primaryType"> & {
  effectiveIconCode?: string;
};
type CurrentLocation = {
  position?: Place["position"];
  locating: boolean;
  onLocate: () => void;
};

function validPosition(place: MapPlace) {
  const { latitude, longitude } = place.position;
  return Number.isFinite(latitude) && Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

export function MapCanvas<T extends MapPlace>({
  places, selected, onSelect, simple = false, currentLocation, markerBadge,
}: {
  places: T[];
  selected?: string;
  onSelect?: (place: T) => void;
  simple?: boolean;
  currentLocation?: CurrentLocation;
  markerBadge?: string;
}) {
  const records = useMyRecordIndex();
  const { surface, runtime, error, level, retry } = useKakaoMap();
  const position = currentLocation?.position;
  const validPlaces = places.filter(validPosition);
  // Selection and saved-state changes must not reset a map the user has moved.
  const coordinates = JSON.stringify(validPlaces.map((place) => [place.position.latitude, place.position.longitude]));

  const fitPlaces = useCallback(() => {
    if (!runtime) return;
    const { maps, map } = runtime;
    const points = JSON.parse(coordinates) as [number, number][];
    if (!points.length) return;
    if (points.length === 1) {
      map.setCenter(new maps.LatLng(...points[0]));
      map.setLevel(DEFAULT_MAP_LEVEL);
      return;
    }
    const bounds = new maps.LatLngBounds();
    points.forEach(([latitude, longitude]) => bounds.extend(new maps.LatLng(latitude, longitude)));
    const horizontalPadding = (surface.current?.clientWidth ?? 650) < 420 ? 36 : 65;
    map.setBounds(bounds, 60, horizontalPadding, 85, horizontalPadding);
  }, [runtime, coordinates, surface]);

  const centerOnLocation = useCallback(() => {
    if (!runtime || !position) return;
    runtime.map.setCenter(new runtime.maps.LatLng(position.latitude, position.longitude));
    runtime.map.setLevel(4);
  }, [runtime, position]);

  useEffect(() => {
    if (!position) fitPlaces();
  }, [fitPlaces, position]);
  useEffect(centerOnLocation, [centerOnLocation]);
  useEffect(() => {
    if (!runtime || !position) return;
    const content = document.createElement("div");
    content.className = styles.currentMarker;
    content.setAttribute("role", "img");
    content.setAttribute("aria-label", "현재 위치");
    const marker = new runtime.maps.CustomOverlay({
      map: runtime.map, content,
      position: new runtime.maps.LatLng(position.latitude, position.longitude),
      clickable: false, xAnchor: 0.5, yAnchor: 0.5, zIndex: 4,
    });
    return () => marker.setMap(null);
  }, [runtime, position]);
  useEffect(() => {
    if (!runtime || !selected) return;
    const place = places.find((item) => item.id === selected);
    if (!place || !validPosition(place)) return;
    const point = new runtime.maps.LatLng(place.position.latitude, place.position.longitude);
    if (!runtime.map.getBounds().contain(point)) runtime.map.panTo(point);
  }, [runtime, selected, places]);

  return (
    <div
      className={`map-canvas ${styles.canvas} ${simple ? "map-simple" : ""}`}
      role="region" aria-label="장소 지도" aria-busy={!runtime && !error}
      data-map-provider="kakao" data-map-ready={!!runtime}
    >
      <div className={styles.surface} ref={surface} />
      {!runtime && (
        <div className={styles.feedback} role={error ? "alert" : "status"}>
          <p>{error ? "지도를 불러오지 못했어요." : "지도를 불러오는 중…"}</p>
          {error && (
            <button type="button" className="button secondary" onClick={retry}>다시 시도</button>
          )}
        </div>
      )}
      {runtime && validPlaces.map((place) => (
        <PlaceMarker
          key={place.id} runtime={runtime} place={place}
          selected={selected === place.id} saved={!!records[place.id]?.saved}
          iconCode={place.effectiveIconCode ?? records[place.id]?.savedPlaceIconCode ?? place.primaryType.code}
          simple={simple} badge={markerBadge} onSelect={() => onSelect?.(place)}
        />
      ))}
      {runtime && !simple && (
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
                centerOnLocation();
                currentLocation.onLocate();
              }}
            >
              <LocateFixed size={19} />
            </button>
          )}
          {(!currentLocation || validPlaces.length > 0) && (
            <button type="button" aria-label="장소 전체 보기" title="장소 전체 보기" onClick={fitPlaces}>
              {currentLocation ? <Scan size={19} /> : <LocateFixed size={19} />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function PlaceMarker({ runtime, place, selected, saved, iconCode, simple, badge, onSelect }: {
  runtime: KakaoMapRuntime;
  place: MapPlace;
  selected: boolean;
  saved: boolean;
  iconCode: string;
  simple: boolean;
  badge?: string;
  onSelect: () => void;
}) {
  const [container, setContainer] = useState<HTMLDivElement>();
  const overlay = useRef<KakaoOverlay | null>(null);
  const { latitude, longitude } = place.position;
  useEffect(() => {
    const content = document.createElement("div");
    content.className = styles.overlay;
    const marker = new runtime.maps.CustomOverlay({
      map: runtime.map, content,
      position: new runtime.maps.LatLng(latitude, longitude),
      clickable: true, xAnchor: 0.5, yAnchor: 0.5, zIndex: 5,
    });
    overlay.current = marker;
    setContainer(content);
    return () => { marker.setMap(null); overlay.current = null; };
  }, [runtime, latitude, longitude]);
  useEffect(() => { overlay.current?.setZIndex(selected ? 20 : 5); }, [selected, container]);
  if (!container) return null;
  return createPortal(
    <button
      type="button"
      className={`map-marker ${styles.marker} ${selected ? "marker-selected" : ""} ${saved ? "marker-saved" : ""}`}
      aria-label={[place.name, badge, saved && "저장됨"].filter(Boolean).join(", ")} aria-pressed={selected}
      onMouseDown={() => runtime.maps.event.preventMap()}
      onTouchStart={() => runtime.maps.event.preventMap()}
      onClick={(event) => { event.stopPropagation(); onSelect(); }}
    >
      {badge && <span className={styles.markerBadge} aria-hidden="true">{badge}</span>}
      <span className="marker-icon">
        <TypeIcon type={iconCode} size={20} />
        {saved && <Bookmark className="marker-bookmark" size={10} fill="currentColor" />}
      </span>
      {!simple && <span className={`marker-name ${styles.markerName}`}>{place.name}</span>}
    </button>,
    container,
  );
}
