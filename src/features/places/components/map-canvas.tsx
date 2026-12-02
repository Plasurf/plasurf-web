"use client";
import { useMyRecordIndex } from "@/features/places/hooks";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, LocateFixed, Minus, Plus, Scan } from "lucide-react";
import type { Place } from "@/lib/api/types";
import type { KakaoOverlay } from "@/lib/kakao-maps";
import type { MapArea } from "@/features/places/queries";
import { TypeIcon } from "@/shared/ui/components";
import { DEFAULT_MAP_LEVEL, MAX_MAP_LEVEL, MIN_MAP_LEVEL, useKakaoMap, type KakaoMapRuntime } from "../use-kakao-map";
import styles from "./map-canvas.module.css";

// A press that moves further than this is a map drag, not a pin tap.
const TAP_SLOP = 8;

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
  fit = true, initialCenter, onIdle, compactFromLevel,
}: {
  places: T[];
  selected?: string;
  onSelect?: (place: T) => void;
  simple?: boolean;
  currentLocation?: CurrentLocation;
  /** A badge for every marker, or per place (undefined hides it). */
  markerBadge?: string | ((place: T) => string | undefined);
  /**
   * true: refit whenever the place list changes. "once": fit the first
   * non-empty list, then leave the camera to the user (area browsing).
   */
  fit?: boolean | "once";
  initialCenter?: Place["position"];
  /** Called with the visible area after the map settles (load, pan, zoom). */
  onIdle?: (area: MapArea) => void;
  /**
   * From this zoom level outward, names are hidden and pins without a badge
   * shrink to dots so dense areas stay readable. The selected pin stays full.
   */
  compactFromLevel?: number;
}) {
  const records = useMyRecordIndex();
  const { surface, runtime, error, level, retry } = useKakaoMap();
  const position = currentLocation?.position;
  const compact = compactFromLevel !== undefined && level >= compactFromLevel;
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

  const fitted = useRef(false);
  useEffect(() => {
    if (!fit || position || !runtime || coordinates === "[]") return;
    if (fit === "once" && fitted.current) return;
    fitted.current = true;
    fitPlaces();
  }, [fit, fitPlaces, position, runtime, coordinates]);
  const startLatitude = initialCenter?.latitude;
  const startLongitude = initialCenter?.longitude;
  useEffect(() => {
    if (!runtime || startLatitude === undefined || startLongitude === undefined) return;
    runtime.map.setCenter(new runtime.maps.LatLng(startLatitude, startLongitude));
    runtime.map.setLevel(4);
  }, [runtime, startLatitude, startLongitude]);
  const reportIdle = useEffectEvent((area: MapArea) => onIdle?.(area));
  const reportsIdle = !!onIdle;
  useEffect(() => {
    if (!runtime || !reportsIdle) return;
    const { maps, map } = runtime;
    const report = () => {
      const bounds = map.getBounds();
      const southWest = bounds.getSouthWest();
      const northEast = bounds.getNorthEast();
      const center = map.getCenter();
      reportIdle({
        bounds: {
          south: southWest.getLat(), west: southWest.getLng(),
          north: northEast.getLat(), east: northEast.getLng(),
        },
        center: { latitude: center.getLat(), longitude: center.getLng() },
      });
    };
    maps.event.addListener(map, "idle", report);
    report();
    return () => maps.event.removeListener(map, "idle", report);
  }, [runtime, reportsIdle]);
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
  // Bring a newly selected place into view once. Depend on the selection and
  // its coordinates only: list re-renders (e.g. after the user pans) must not
  // pull the camera back to the selected marker.
  const selectedPlace = places.find((item) => item.id === selected);
  const selectedPoint = selectedPlace && validPosition(selectedPlace)
    ? [selectedPlace.position.latitude, selectedPlace.position.longitude] as const
    : undefined;
  const selectedLatitude = selectedPoint?.[0];
  const selectedLongitude = selectedPoint?.[1];
  useEffect(() => {
    if (!runtime || !selected || selectedLatitude === undefined || selectedLongitude === undefined) return;
    const point = new runtime.maps.LatLng(selectedLatitude, selectedLongitude);
    if (!runtime.map.getBounds().contain(point)) runtime.map.panTo(point);
  }, [runtime, selected, selectedLatitude, selectedLongitude]);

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
      {runtime && validPlaces.map((place) => {
        const badge = typeof markerBadge === "function" ? markerBadge(place) : markerBadge;
        const isSelected = selected === place.id;
        return (
          <PlaceMarker
            key={place.id} runtime={runtime} place={place}
            selected={isSelected} saved={!!records[place.id]?.saved}
            iconCode={place.effectiveIconCode ?? records[place.id]?.savedPlaceIconCode ?? place.primaryType.code}
            simple={simple || (compact && !isSelected)}
            dot={compact && !isSelected && !badge}
            badge={badge}
            onSelect={() => onSelect?.(place)}
          />
        );
      })}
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

function PlaceMarker({ runtime, place, selected, saved, iconCode, simple, dot = false, badge, onSelect }: {
  runtime: KakaoMapRuntime;
  place: MapPlace;
  selected: boolean;
  saved: boolean;
  iconCode: string;
  simple: boolean;
  /** Render as a small dot (dense, zoomed-out areas). */
  dot?: boolean;
  badge?: string;
  onSelect: () => void;
}) {
  const [container, setContainer] = useState<HTMLDivElement>();
  const overlay = useRef<KakaoOverlay | null>(null);
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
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
      onPointerDown={(event) => { press.current = { id: event.pointerId, x: event.clientX, y: event.clientY }; }}
      onPointerCancel={() => { press.current = null; }}
      onPointerUp={(event) => {
        const start = press.current;
        press.current = null;
        if (!start || start.id !== event.pointerId) return;
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) return;
        event.stopPropagation();
        onSelect();
      }}
      // Pointer taps are handled above; this keeps Enter/Space working.
      onClick={(event) => { event.stopPropagation(); if (event.detail === 0) onSelect(); }}
    >
      {badge && <span className={styles.markerBadge} aria-hidden="true">{badge}</span>}
      {dot ? <span className={styles.dotMark} aria-hidden="true" /> : <span className="marker-icon">
        <TypeIcon type={iconCode} size={20} />
        {saved && <Bookmark className="marker-bookmark" size={10} fill="currentColor" />}
      </span>}
      {!simple && <span className={`marker-name ${styles.markerName}`}>{place.name}</span>}
    </button>,
    container,
  );
}
