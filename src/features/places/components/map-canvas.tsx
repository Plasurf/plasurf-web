"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Place } from "@/lib/data/types";
import type { MapArea } from "@/features/places/map-area";
import { useKakaoMap } from "../use-kakao-map";
import { groupPoints } from "../map-clusters";
import { ClusterMarker } from "./cluster-marker";
import { useCameraRequests, useFitPlaces, useIdleReports, useLocationOnMap, useReveal, useSelectionInView } from "./map-canvas-camera";
import { MapControls } from "./map-controls";
import { ClusterPlacesDialog } from "./cluster-places-dialog";
import { PlaceMarker, type MapPlace } from "./place-marker";
import styles from "./map-canvas.module.css";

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

export type CurrentLocation = {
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

  // Camera hooks, in this order (map-canvas-camera.ts): the load-time camera
  // is set before the first idle report.
  // Whether the user has used the map (drag, wheel, pinch, a control or a
  // pin): a one-time fit arriving later must not undo what they chose.
  const touched = useRef(false);
  const markTouched = () => { touched.current = true; };
  const fitPlaces = useFitPlaces(runtime, coordinates, surface, fit, position, touched);
  useCameraRequests(runtime, { initialCenter, camera, zoomIn });
  useIdleReports(runtime, onIdle);
  const centerOnLocation = useLocationOnMap(runtime, currentLocation);
  const selectedPlace = places.find((item) => item.id === selected);
  useSelectionInView(runtime, selected, selectedPlace && validPosition(selectedPlace)
    ? [selectedPlace.position.latitude, selectedPlace.position.longitude] : undefined);
  useReveal(runtime, surface, reveal);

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
      onPointerDownCapture={markTouched} onWheelCapture={markTouched} onClickCapture={markTouched}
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
        <MapControls
          runtime={runtime}
          level={level}
          currentLocation={currentLocation}
          onCenterOnLocation={centerOnLocation}
          onFitPlaces={validPlaces.length > 0 || !currentLocation ? fitPlaces : undefined}
        />
      )}
    </div>
  );
}
