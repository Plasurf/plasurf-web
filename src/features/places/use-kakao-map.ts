"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_MAP_VIEW } from "./default-map-view";
import { loadKakaoMaps, type KakaoMap, type KakaoMaps } from "@/lib/kakao-maps";

export const DEFAULT_MAP_LEVEL = 3;
export const MIN_MAP_LEVEL = 1;
export const MAX_MAP_LEVEL = 14;

export type KakaoMapRuntime = { maps: KakaoMaps; map: KakaoMap };

type MapState =
  | { status: "loading" | "error" }
  | { status: "ready"; runtime: KakaoMapRuntime };

export function useKakaoMap() {
  const surface = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<MapState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [level, setLevel] = useState(DEFAULT_MAP_LEVEL);

  useEffect(() => {
    const container = surface.current;
    if (!container) return;

    let active = true;
    let dispose: (() => void) | undefined;
    setState({ status: "loading" });

    loadKakaoMaps().then((maps) => {
      if (!active) return;

      const map = new maps.Map(container, {
        // Until a camera request or a fit says otherwise.
        center: new maps.LatLng(DEFAULT_MAP_VIEW.position.latitude, DEFAULT_MAP_VIEW.position.longitude),
        level: DEFAULT_MAP_LEVEL,
      });
      map.setMinLevel(MIN_MAP_LEVEL);
      map.setMaxLevel(MAX_MAP_LEVEL);

      const updateLevel = () => setLevel(map.getLevel());
      const observer = new ResizeObserver(() => {
        const center = map.getCenter();
        map.relayout();
        map.setCenter(center);
      });
      maps.event.addListener(map, "zoom_changed", updateLevel);
      observer.observe(container);
      dispose = () => {
        observer.disconnect();
        maps.event.removeListener(map, "zoom_changed", updateLevel);
        container.replaceChildren();
      };

      updateLevel();
      setState({ status: "ready", runtime: { maps, map } });
    }).catch(() => {
      if (active) setState({ status: "error" });
    });

    return () => {
      active = false;
      dispose?.();
    };
  }, [attempt]);

  return {
    surface,
    runtime: state.status === "ready" ? state.runtime : undefined,
    error: state.status === "error",
    level,
    retry: () => setAttempt((current) => current + 1),
  };
}
