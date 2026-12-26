"use client";

import { useCallback, useEffect, useEffectEvent, useRef, type RefObject } from "react";
import type { Place } from "@/lib/data/types";
import { revealOffset, type MapArea } from "@/features/places/map-area";
import { DEFAULT_MAP_LEVEL, MIN_MAP_LEVEL, type KakaoMapRuntime } from "../use-kakao-map";
import type { CameraRequest, CurrentLocation, RevealRequest } from "./map-canvas";
import styles from "./map-canvas.module.css";

// How MapCanvas moves and reads its camera, one concern per hook. MapCanvas
// calls them in this order, and the order matters: a camera set on load
// (initialCenter, camera) runs before the first idle report, so the first
// area reported is the one the camera was set to.

// Keep a revealed pin this far from the edges of the unobstructed area.
const REVEAL_MARGIN = 48;

type Runtime = KakaoMapRuntime | null | undefined;

/**
 * Fitting the camera to the places. true: refit whenever the place list
 * changes. "once": fit the first non-empty list, then leave the camera to the
 * user, and yield to the current location (the user's surroundings come
 * first) and to a user who already used the map (`touched`) while the places
 * were loading. Returns the fit itself, for the "show all places" control.
 */
export function useFitPlaces(
  runtime: Runtime, coordinates: string, surface: RefObject<HTMLDivElement | null>,
  fit: boolean | "once", position: Place["position"] | undefined, touched: RefObject<boolean>,
) {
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

  const fitted = useRef(false);
  useEffect(() => {
    if (!fit || !runtime || coordinates === "[]") return;
    if (fit === "once" && (position || fitted.current || touched.current)) return;
    fitted.current = true;
    fitPlaces();
  }, [fit, fitPlaces, position, runtime, coordinates, touched]);
  return fitPlaces;
}

/** Camera moves asked by the parent: where to start, a one-off move (by key), zooming in a level. */
export function useCameraRequests(runtime: Runtime, { initialCenter, camera, zoomIn }: {
  initialCenter?: Place["position"];
  camera?: CameraRequest;
  zoomIn?: number;
}) {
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
}

/** Reports the visible area and zoom level once the map has loaded and after each pan or zoom. */
export function useIdleReports(runtime: Runtime, onIdle?: (area: MapArea, level: number) => void) {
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
}

/**
 * The current location on the map: its marker, and centring on it when it
 * arrives (or is refreshed), not when autoCenter flips back on (leaving
 * search keeps the user's view). Returns the centring, for the control.
 */
export function useLocationOnMap(runtime: Runtime, currentLocation?: CurrentLocation) {
  const position = currentLocation?.position;
  const locationLevel = currentLocation?.level ?? 4;
  const centerOnLocation = useCallback(() => {
    if (!runtime || !position) return;
    runtime.map.setCenter(new runtime.maps.LatLng(position.latitude, position.longitude));
    runtime.map.setLevel(locationLevel);
  }, [runtime, position, locationLevel]);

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
  return centerOnLocation;
}

/**
 * Brings a newly selected place into view once. Depends on the selection and
 * its coordinates only: list re-renders (e.g. after the user pans) must not
 * pull the camera back to the selected marker.
 */
export function useSelectionInView(runtime: Runtime, selected?: string, point?: readonly [number, number]) {
  const latitude = point?.[0];
  const longitude = point?.[1];
  useEffect(() => {
    if (!runtime || !selected || latitude === undefined || longitude === undefined) return;
    const target = new runtime.maps.LatLng(latitude, longitude);
    if (runtime.map.getBounds().contain(target)) return;
    runtime.map.panTo(target);
  }, [runtime, selected, latitude, longitude]);
}

/**
 * Reveal: if the position is off screen or under something covering the map
 * (page edges, a card row), pan just enough to centre it in the part of the
 * map that is actually visible. The zoom level is kept.
 */
export function useReveal(runtime: Runtime, surface: RefObject<HTMLDivElement | null>, reveal?: RevealRequest) {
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
}
