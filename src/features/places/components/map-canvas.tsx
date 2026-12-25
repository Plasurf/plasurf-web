"use client";

import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LocateFixed, Minus, Plus, Scan } from "lucide-react";
import type { Place } from "@/lib/data/types";
import { revealOffset, type MapArea } from "@/features/places/map-area";
import { DEFAULT_MAP_LEVEL, MAX_MAP_LEVEL, MIN_MAP_LEVEL, useKakaoMap } from "../use-kakao-map";
import { groupPoints } from "../map-clusters";
import { ClusterMarker } from "./cluster-marker";
import { ClusterPlacesDialog } from "./cluster-places-dialog";
import { PlaceMarker, type MapPlace } from "./place-marker";
import styles from "./map-canvas.module.css";

// Keep a revealed pin this far from the edges of the unobstructed area.
const REVEAL_MARGIN = 48;
// Pins closer than this on screen (px) are grouped: full pins are larger
// than zoomed-out dots, so they need more room.
const PIN_GROUP_RADIUS = 40;
const DOT_GROUP_RADIUS = 20;
// Count circles are up to 40px wide: groups closer than this are merged.
const GROUP_MERGE_RADIUS = 44;

/** Ask the map to bring a position into the unobstructed view. */
export type RevealRequest = {
  position: Place["position"];
  /** Changes for every request, so repeating the same place still works. */
  seq: number;
  /**
   * Viewport y (px) below which the map is covered, e.g. by a card row.
   * Read when the reveal runs (after render), so a row opening in the same
   * update is measured.
   */
  safeBottom?: () => number | undefined;
};

/** Move the camera once: changing `key` repeats the request. */
export type CameraRequest = {
  position: Place["position"];
  level: number;
  key: string | number;
};

type CurrentLocation = {
  position?: Place["position"];
  locating: boolean;
  onLocate: () => void;
  /** Move to the location when it first becomes known (default true). */
  autoCenter?: boolean;
  /** Zoom level used when centring on the location (default 4). */
  level?: number;
};

function validPosition(place: MapPlace) {
  const { latitude, longitude } = place.position;
  return Number.isFinite(latitude) && Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

export function MapCanvas<T extends MapPlace>({
  places, selected, onSelect, simple = false, currentLocation, markerBadge,
  fit = true, initialCenter, camera, onIdle, compactFromLevel, reveal, zoomIn,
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
  camera?: CameraRequest;
  /** Called with the visible area and zoom level after the map settles (load, pan, zoom). */
  onIdle?: (area: MapArea, level: number) => void;
  reveal?: RevealRequest;
  /** Changes to zoom in one level (e.g. "show more" when only some places were drawn). */
  zoomIn?: number;
  /**
   * From this zoom level outward, names are hidden and pins shrink to dots so
   * dense areas stay readable; a badged place is a slightly larger square and
   * a selected dot stays a dot.
   */
  compactFromLevel?: number;
}) {
  const { surface, runtime, error, level, retry } = useKakaoMap();
  const position = currentLocation?.position;
  const compact = compactFromLevel !== undefined && level >= compactFromLevel;
  const validPlaces = places.filter(validPosition);
  // Pins are memoised; hand them one stable callback that reads the latest
  // props, so a parent re-render doesn't re-render every pin.
  const latest = useRef({ places, onSelect });
  useLayoutEffect(() => { latest.current = { places, onSelect }; });
  const selectPin = useCallback((id: string) => {
    const place = latest.current.places.find((item) => item.id === id);
    if (place) latest.current.onSelect?.(place);
  }, []);
  // The group whose place list is open, by its places' ids.
  const [openGroup, setOpenGroup] = useState<string[]>();
  const pickFromGroup = useCallback((id: string) => {
    setOpenGroup(undefined);
    selectPin(id);
  }, [selectPin]);
  // Selection and saved-state changes must not reset a map the user has moved.
  const coordinates = useMemo(
    () => JSON.stringify(validPlaces.map((place) => [place.position.latitude, place.position.longitude])),
    [validPlaces],
  );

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

  const locationLevel = currentLocation?.level ?? 4;
  const centerOnLocation = useCallback(() => {
    if (!runtime || !position) return;
    runtime.map.setCenter(new runtime.maps.LatLng(position.latitude, position.longitude));
    runtime.map.setLevel(locationLevel);
  }, [runtime, position, locationLevel]);

  // "once" yields to the current location (the user's surroundings come
  // first); `true` (e.g. search results) fits even when the location is known.
  const fitted = useRef(false);
  useEffect(() => {
    if (!fit || !runtime || coordinates === "[]") return;
    if (fit === "once" && (position || fitted.current)) return;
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
  const cameraKey = camera?.key;
  const cameraTarget = useEffectEvent(() => camera);
  useEffect(() => {
    const request = cameraTarget();
    if (!runtime || !request) return;
    runtime.map.setCenter(new runtime.maps.LatLng(request.position.latitude, request.position.longitude));
    runtime.map.setLevel(request.level);
  }, [runtime, cameraKey]);
  useEffect(() => {
    if (!runtime || !zoomIn) return;
    runtime.map.setLevel(Math.max(MIN_MAP_LEVEL, runtime.map.getLevel() - 1));
  }, [runtime, zoomIn]);
  const reportIdle = useEffectEvent((area: MapArea, level: number) => onIdle?.(area, level));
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
      }, map.getLevel());
    };
    maps.event.addListener(map, "idle", report);
    report();
    return () => maps.event.removeListener(map, "idle", report);
  }, [runtime, reportsIdle]);
  // Centre on a location when it arrives (or is refreshed), not when
  // autoCenter flips back on: leaving search keeps the user's view.
  const autoCenter = currentLocation?.autoCenter ?? true;
  const seenPosition = useRef<Place["position"]>(undefined);
  useEffect(() => {
    if (!runtime || !position || seenPosition.current === position) return;
    seenPosition.current = position;
    if (autoCenter) centerOnLocation();
  }, [runtime, position, autoCenter, centerOnLocation]);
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
    if (runtime.map.getBounds().contain(point)) return;
    runtime.map.panTo(point);
  }, [runtime, selected, selectedLatitude, selectedLongitude]);

  // Reveal: if the position is off screen or under something covering the
  // map (page edges, a card row), pan just enough to centre it in the part
  // of the map that is actually visible. The zoom level is kept.
  const revealSeq = reveal?.seq;
  const revealTarget = useEffectEvent(() => reveal);
  useEffect(() => {
    const request = revealTarget();
    const element = surface.current;
    if (!runtime || !request || !element) return;
    const box = element.getBoundingClientRect();
    const point = runtime.map.getProjection().containerPointFromCoords(
      new runtime.maps.LatLng(request.position.latitude, request.position.longitude),
    );
    // The visible part of the map, in container pixels.
    const offset = revealOffset(point, {
      top: Math.max(0, -box.top) + REVEAL_MARGIN,
      bottom: Math.min(box.height, (request.safeBottom?.() ?? window.innerHeight) - box.top) - REVEAL_MARGIN,
      left: REVEAL_MARGIN,
      right: box.width - REVEAL_MARGIN,
    });
    if (!offset) return;
    runtime.map.panBy(offset.dx, offset.dy);
  }, [runtime, revealSeq, surface]);

  const badgeFor = (place: T) => typeof markerBadge === "function" ? markerBadge(place) : markerBadge;
  // The open group's places as loaded now; none left (the list changed
  // underneath) closes it.
  const openPlaces = openGroup ? validPlaces.filter(({ id }) => openGroup.includes(id)) : [];
  if (openGroup && !openPlaces.length) setOpenGroup(undefined);

  // Group overlapping pins at this zoom level (re-rendered on zoom). The
  // selected place always stays its own pin.
  const groups: T[][] = [];
  if (runtime) {
    const projection = runtime.map.getProjection();
    const byId = new Map(validPlaces.map((place) => [place.id, place]));
    const points = validPlaces.map((place) => ({
      id: place.id,
      ...projection.containerPointFromCoords(new runtime.maps.LatLng(place.position.latitude, place.position.longitude)),
    }));
    for (const ids of groupPoints(points, compact ? DOT_GROUP_RADIUS : PIN_GROUP_RADIUS, new Set(selected ? [selected] : []), GROUP_MERGE_RADIUS))
      groups.push(ids.map((id) => byId.get(id)!));
  }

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
      {runtime && groups.map((group) => {
        if (group.length > 1) {
          const key = group.map(({ id }) => id).join(",");
          return (
            <ClusterMarker
              key={`group:${key}`} runtime={runtime} places={group}
              onOpen={setOpenGroup}
            />
          );
        }
        const [place] = group;
        const badge = badgeFor(place);
        const isSelected = selected === place.id;
        return (
          <PlaceMarker
            key={place.id} runtime={runtime} place={place}
            selected={isSelected} saved={!!place.savedByMe}
            iconCode={place.effectiveIconCode ?? place.primaryType.iconCode}
            simple={simple || compact}
            dot={compact}
            badge={badge}
            onSelect={selectPin}
          />
        );
      })}
      {openPlaces.length > 0 && (
        <ClusterPlacesDialog
          rows={openPlaces.map((place) => ({ place, badge: badgeFor(place), saved: !!place.savedByMe }))}
          onPick={pickFromGroup}
          onClose={() => setOpenGroup(undefined)}
        />
      )}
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
