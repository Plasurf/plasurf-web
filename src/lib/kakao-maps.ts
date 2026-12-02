export interface KakaoLatLng {
  getLat(): number;
  getLng(): number;
}
export interface KakaoBounds {
  extend(position: KakaoLatLng): void;
  contain(position: KakaoLatLng): boolean;
  getSouthWest(): KakaoLatLng;
  getNorthEast(): KakaoLatLng;
}
export interface KakaoMap {
  setCenter(position: KakaoLatLng): void;
  getCenter(): KakaoLatLng;
  setLevel(level: number): void;
  getLevel(): number;
  setBounds(bounds: KakaoBounds, top?: number, right?: number, bottom?: number, left?: number): void;
  getBounds(): KakaoBounds;
  setMinLevel(level: number): void;
  setMaxLevel(level: number): void;
  panTo(position: KakaoLatLng): void;
  /** Smoothly moves the view by a pixel offset. */
  panBy(dx: number, dy: number): void;
  getProjection(): KakaoProjection;
  relayout(): void;
}
export interface KakaoProjection {
  /** Pixel position inside the map container for a coordinate. */
  containerPointFromCoords(position: KakaoLatLng): { x: number; y: number };
}
export interface KakaoOverlay {
  setMap(map: KakaoMap | null): void;
  setZIndex(index: number): void;
}
export interface KakaoMaps {
  load(callback: () => void): void;
  Map: new (container: HTMLElement, options: { center: KakaoLatLng; level: number }) => KakaoMap;
  LatLng: new (latitude: number, longitude: number) => KakaoLatLng;
  LatLngBounds: new () => KakaoBounds;
  CustomOverlay: new (options: {
    map: KakaoMap;
    content: HTMLElement;
    position: KakaoLatLng;
    clickable: boolean;
    xAnchor: number;
    yAnchor: number;
    zIndex: number;
  }) => KakaoOverlay;
  event: {
    addListener(target: KakaoMap, name: string, callback: () => void): void;
    removeListener(target: KakaoMap, name: string, callback: () => void): void;
    preventMap(): void;
  };
}
declare global {
  interface Window { kakao?: { maps: KakaoMaps }; }
}
let pending: Promise<KakaoMaps> | undefined;

// All maps, including development remounts, share one SDK request.
export function loadKakaoMaps() {
  if (typeof window === "undefined")
    return Promise.reject(new Error("지도는 브라우저에서 사용할 수 있어요."));
  if (typeof window.kakao?.maps?.Map === "function")
    return Promise.resolve(window.kakao.maps);
  if (pending) return pending;
  const appKey = process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY;
  if (!appKey) return Promise.reject(new Error("카카오 지도 키가 설정되지 않았어요."));

  pending = new Promise<KakaoMaps>((resolve, reject) => {
    const script = document.createElement("script");
    script.id = "plasurf-kakao-maps-sdk";
    script.async = true;
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false`;
    const timer = window.setTimeout(() => fail(), 15_000);
    function clear() {
      window.clearTimeout(timer);
      script.onload = null;
      script.onerror = null;
    }
    function fail() {
      clear();
      script.remove();
      reject(new Error("카카오 지도를 불러오지 못했어요."));
    }
    script.onerror = fail;
    script.onload = () => {
      const maps = window.kakao?.maps;
      if (!maps?.load) return fail();
      try {
        maps.load(() => {
          if (typeof maps.Map !== "function") return fail();
          clear();
          resolve(maps);
        });
      } catch { fail(); }
    };
    document.head.appendChild(script);
  }).catch((error) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
