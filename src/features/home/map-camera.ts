import type { Place } from "@/lib/data/types";

// Where the home map was last looking in this tab, so coming back (Back from
// a place, the map tab again) opens it there (screens.md: 홈 지도).

const KEY = "plasurf.homeMap.camera";

export type MapCamera = { position: Place["position"]; level: number };

export function readMapCamera(): MapCamera | undefined {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as MapCamera | null;
    const { latitude, longitude } = value?.position ?? {};
    if (!value || !Number.isFinite(latitude) || !Number.isFinite(longitude) || !Number.isInteger(value.level)) return undefined;
    return value;
  } catch {
    return undefined;
  }
}

export function saveMapCamera(camera: MapCamera) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(camera));
  } catch {
    // Without session storage the map simply opens fresh next time.
  }
}
