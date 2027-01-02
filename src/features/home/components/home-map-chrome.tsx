"use client";

import type { ReactNode } from "react";
import type { LocationStatus } from "@/features/location/use-current-location";
import { LoadError } from "@/shared/ui/components";

import { NEW_DAYS } from "@/lib/data/places";
import { REASON_BADGE, homeMapFilterParam, type HomeMapFilter } from "../map-places";
import styles from "./home.module.css";

// The parts of the home map around the canvas: the filter chips above it and
// the status line below it. HomeMap owns the data; these only render it.

const FILTERS: { id: HomeMapFilter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "review", label: "지인 새 기록" },
  { id: "trending", label: "인기" },
  { id: "opened", label: "새로 오픈" },
];

/** Update home map URL parameters without a router navigation (`null` removes one). */
export function setMapParams(patch: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  // Keep only our own history marker: passing Next's internal state through
  // makes the router treat this as its own navigation and skip the update.
  const placeFeed = window.history.state?.homePlaceFeed;
  window.history.replaceState(placeFeed ? { homePlaceFeed: placeFeed } : null, "", url);
}

export function setFilterParam(filter: HomeMapFilter) {
  setMapParams({ layer: homeMapFilterParam(filter) });
}

// Every chip is always shown so the row doesn't shift as the map moves;
// counts describe the visible area and may be 0.
export function MapFilters({
  filter,
  counts,
  onChange,
}: {
  filter: HomeMapFilter;
  counts: Record<HomeMapFilter, number>;
  onChange: (filter: HomeMapFilter) => void;
}) {
  return (
    <div className={styles.mapFilters} role="group" aria-label="지도에 표시할 장소">
      {FILTERS.map(({ id, label }) => (
        <button key={id} type="button" aria-pressed={filter === id} onClick={() => onChange(id)}>
          {id !== "all" && <span className={styles.chipBadge} aria-hidden="true">{REASON_BADGE[id]}</span>}
          {label}
          <span className={styles.filterCount}>{counts[id]}</span>
        </button>
      ))}
    </div>
  );
}

export const EMPTY: Record<HomeMapFilter, string> = {
  all: "이 지역에는 표시할 장소가 없어요. 지도를 옮겨 보세요.",
  review: `최근 ${NEW_DAYS}일 동안 지인이 남긴 새 기록이 없어요.`,
  trending: "지금 인기 있는 장소가 없어요.",
  opened: "최근 새로 문을 연 장소가 없어요.",
};

export type MapLoadState =
  | { kind: "failed"; retrying: boolean; onRetry: () => void; text?: string }
  | { kind: "loading"; text?: string }
  /** `capped`: the API sent part of the area (truncated) or not every place fit; `onZoomIn` narrows it. */
  | { kind: "ready"; shown: number; capped: boolean; onZoomIn?: () => void };

/** One line under the map: an error, loading, empty, cap notice or legend. */
export function MapStatus({
  load,
  empty,
  legend = true,
  location,
  emptyActions,
}: {
  load: MapLoadState;
  /** Shown when nothing matches. */
  empty: string;
  /** The NEW/HOT/OPEN legend (curated mode only). */
  legend?: boolean;
  location: LocationStatus;
  /** Links shown with the empty note (where to find places or people). */
  emptyActions?: ReactNode;
}) {
  return (
    <>
      {load.kind === "failed" ? (
        <LoadError className={styles.feedback} message={load.text ?? "지인의 장소를 불러오지 못했어요."} retrying={load.retrying} onRetry={load.onRetry} />
      ) : load.kind === "loading" ? (
        <p className={styles.feedback} role="status">{load.text ?? "지인의 장소를 불러오는 중…"}</p>
      ) : load.shown === 0 ? (
        <p className={styles.feedback} role="status">
          <span>{empty}</span>
          {emptyActions}
        </p>
      ) : load.capped ? (
        <p className={styles.feedback} role="status">
          <span>이 지역의 장소가 많아 일부인 {load.shown}곳만 보여드려요. 지도를 확대하면 더 보여요.</span>
          {load.onZoomIn && <button type="button" className="text-link" onClick={load.onZoomIn}>지도 확대</button>}
        </p>
      ) : legend ? (
        <p className={`${styles.feedback} ${styles.legend}`}>
          <span><b>NEW</b> 최근 {NEW_DAYS}일 지인 리뷰</span>
          <span><b>HOT</b> 이번 주 인기</span>
          <span><b>OPEN</b> 최근 문을 연 곳</span>
        </p>
      ) : null}
      {location === "denied" && (
        <p className={styles.feedback} role="status">브라우저에서 위치 권한을 허용하면 현재 위치와 거리를 볼 수 있어요.</p>
      )}
      {location === "unavailable" && (
        <p className={styles.feedback} role="status">현재 위치를 확인하지 못했어요.</p>
      )}
    </>
  );
}
