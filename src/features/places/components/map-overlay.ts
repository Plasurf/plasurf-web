"use client";
import { useEffect, useRef, useState, type PointerEvent, type TouchEvent, type MouseEvent } from "react";
import type { KakaoOverlay } from "@/lib/kakao-maps";
import type { KakaoMapRuntime } from "../use-kakao-map";
import styles from "./map-canvas.module.css";

// A press that moves further than this is a map drag, not a tap.
const TAP_SLOP = 8;

/**
 * A Kakao CustomOverlay at a position, giving the element to portal a
 * marker into. Not "clickable": the map must still receive a drag that
 * starts on a marker (dense areas are mostly markers under a finger), so
 * taps are detected from pointer movement instead (see useTap).
 */
export function useMapOverlay(runtime: KakaoMapRuntime, latitude: number, longitude: number, zIndex: number) {
  // Markers render only once the map has loaded (in the browser), so the
  // element can be made on the first render.
  const [content] = useState(() => {
    const element = document.createElement("div");
    element.className = styles.overlay;
    return element;
  });
  const overlay = useRef<KakaoOverlay | null>(null);
  useEffect(() => {
    const marker = new runtime.maps.CustomOverlay({
      map: runtime.map, content,
      position: new runtime.maps.LatLng(latitude, longitude),
      clickable: false, xAnchor: 0.5, yAnchor: 0.5, zIndex: 5,
    });
    overlay.current = marker;
    return () => { marker.setMap(null); overlay.current = null; };
  }, [runtime, content, latitude, longitude]);
  useEffect(() => { overlay.current?.setZIndex(zIndex); }, [zIndex, latitude, longitude]);
  return content;
}

/** Button handlers that run `onTap` on a tap or Enter/Space, but not after a map drag. */
export function useTap(onTap: () => void) {
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const tapped = useRef(false);
  return {
    onPointerDown: (event: PointerEvent) => { press.current = { id: event.pointerId, x: event.clientX, y: event.clientY }; },
    onPointerCancel: () => { press.current = null; },
    onPointerUp: (event: PointerEvent) => {
      const start = press.current;
      press.current = null;
      if (!start || start.id !== event.pointerId) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) return;
      event.stopPropagation();
      tapped.current = event.pointerType === "touch";
      onTap();
    },
    // A touch tap acts on release; the browser's follow-up click would land
    // on whatever the tap just rendered under the finger. Cancel it.
    onTouchEnd: (event: TouchEvent) => {
      if (!tapped.current) return;
      tapped.current = false;
      event.preventDefault();
    },
    // Pointer taps are handled above; this keeps Enter/Space working.
    onClick: (event: MouseEvent) => { event.stopPropagation(); if (event.detail === 0) onTap(); },
  };
}
