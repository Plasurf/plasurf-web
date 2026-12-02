"use client";
import { useMyRecordIndex } from "@/features/places/hooks";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, LocateFixed, Minus, Plus } from "lucide-react";
import type { Place } from "@/lib/api/types";
import { loadKakaoMaps, type KakaoMap, type KakaoMaps, type KakaoOverlay } from "@/lib/kakao-maps";
import { TypeIcon } from "@/shared/ui/components";
import styles from "./map-canvas.module.css";

type MapPlace = Pick<Place, "id" | "name" | "position" | "primaryType"> & {
  effectiveIconCode?: string;
};
type Runtime = { maps: KakaoMaps; map: KakaoMap };

function validPosition(place: MapPlace) {
  const { latitude, longitude } = place.position;
  return Number.isFinite(latitude) && Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

export function MapCanvas<T extends MapPlace>({
  places, selected, onSelect, simple = false,
}: {
  places: T[];
  selected?: string;
  onSelect?: (place: T) => void;
  simple?: boolean;
}) {
  const records = useMyRecordIndex();
  const surface = useRef<HTMLDivElement>(null);
  const [runtime, setRuntime] = useState<Runtime>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [level, setLevel] = useState(3);
  const validPlaces = places.filter(validPosition);
  // Selection and saved-state changes must not reset a map the user has moved.
  const coordinates = JSON.stringify(validPlaces.map((place) => [place.position.latitude, place.position.longitude]));

  useEffect(() => {
    const container = surface.current;
    if (!container) return;
    let active = true;
    let cleanup = () => { };
    setError(false);
    setRuntime(undefined);
    loadKakaoMaps().then((maps) => {
      if (!active) return;
      const map = new maps.Map(container, {
        center: new maps.LatLng(37.5445, 127.045), level: 3,
      });
      map.setMinLevel(1);
      map.setMaxLevel(14);
      const updateLevel = () => setLevel(map.getLevel());
      maps.event.addListener(map, "zoom_changed", updateLevel);
      const observer = new ResizeObserver(() => {
        const center = map.getCenter();
        map.relayout();
        map.setCenter(center);
      });
      observer.observe(container);
      cleanup = () => {
        observer.disconnect();
        maps.event.removeListener(map, "zoom_changed", updateLevel);
        container.replaceChildren();
      };
      setRuntime({ maps, map });
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; cleanup(); };
  }, [retry]);

  const fitPlaces = useCallback(() => {
    if (!runtime) return;
    const { maps, map } = runtime;
    const points = JSON.parse(coordinates) as [number, number][];
    if (!points.length) return;
    if (points.length === 1) {
      map.setCenter(new maps.LatLng(...points[0]));
      map.setLevel(3);
      return;
    }
    const bounds = new maps.LatLngBounds();
    points.forEach(([latitude, longitude]) => bounds.extend(new maps.LatLng(latitude, longitude)));
    const horizontalPadding = (surface.current?.clientWidth ?? 650) < 420 ? 36 : 65;
    map.setBounds(bounds, 60, horizontalPadding, 85, horizontalPadding);
  }, [runtime, coordinates]);

  useEffect(() => { fitPlaces(); }, [fitPlaces]);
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
            <button type="button" className="button secondary" onClick={() => setRetry((value) => value + 1)}>다시 시도</button>
          )}
        </div>
      )}
      {runtime && validPlaces.map((place) => (
        <PlaceMarker
          key={place.id} runtime={runtime} place={place}
          selected={selected === place.id} saved={!!records[place.id]?.saved}
          iconCode={place.effectiveIconCode ?? records[place.id]?.savedPlaceIconCode ?? place.primaryType.code}
          simple={simple} onSelect={() => onSelect?.(place)}
        />
      ))}
      {runtime && !simple && (
        <div className={`map-controls ${styles.controls}`}>
          <button type="button" aria-label="지도 확대" disabled={level <= 1} onClick={() => runtime.map.setLevel(runtime.map.getLevel() - 1)}><Plus size={19} /></button>
          <button type="button" aria-label="지도 축소" disabled={level >= 14} onClick={() => runtime.map.setLevel(runtime.map.getLevel() + 1)}><Minus size={19} /></button>
          <button type="button" aria-label="장소 전체 보기" onClick={fitPlaces}><LocateFixed size={19} /></button>
        </div>
      )}
    </div>
  );
}

function PlaceMarker({ runtime, place, selected, saved, iconCode, simple, onSelect }: {
  runtime: Runtime;
  place: MapPlace;
  selected: boolean;
  saved: boolean;
  iconCode: string;
  simple: boolean;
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
      aria-label={`${place.name}${saved ? ", 저장됨" : ""}`} aria-pressed={selected}
      onMouseDown={() => runtime.maps.event.preventMap()}
      onTouchStart={() => runtime.maps.event.preventMap()}
      onClick={(event) => { event.stopPropagation(); onSelect(); }}
    >
      <span className="marker-icon">
        <TypeIcon type={iconCode} size={20} />
        {saved && <Bookmark className="marker-bookmark" size={10} fill="currentColor" />}
      </span>
      {!simple && <span className={`marker-name ${styles.markerName}`}>{place.name}</span>}
    </button>,
    container,
  );
}
