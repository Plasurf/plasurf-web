"use client";

import { RECENT_DAYS, REASON_BADGE, homeMapFilterParam, type HomeMapFilter } from "../map-places";
import styles from "./home.module.css";

// The parts of the home map around the canvas: the filter chips above it and
// the status line below it. HomeMap owns the data; these only render it.

const FILTERS: { id: HomeMapFilter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "review", label: "지인 새 기록" },
  { id: "trending", label: "인기" },
  { id: "opened", label: "새로 오픈" },
];

/** Write the filter to the URL (`layer`) without a router navigation. */
export function setFilterParam(filter: HomeMapFilter) {
  const url = new URL(window.location.href);
  const value = homeMapFilterParam(filter);
  if (value) url.searchParams.set("layer", value);
  else url.searchParams.delete("layer");
  // Keep only our own history marker: passing Next's internal state through
  // makes the router treat this as its own navigation and skip the update.
  const placeFeed = window.history.state?.homePlaceFeed;
  window.history.replaceState(placeFeed ? { homePlaceFeed: placeFeed } : null, "", url);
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

const EMPTY: Record<HomeMapFilter, string> = {
  all: "이 지역에는 표시할 장소가 없어요. 지도를 옮겨 보세요.",
  review: `최근 ${RECENT_DAYS}일 동안 지인이 남긴 새 기록이 없어요.`,
  trending: "지금 인기 있는 장소가 없어요.",
  opened: "최근 새로 문을 연 장소가 없어요.",
};

export type MapLoadState =
  | { kind: "failed"; retrying: boolean; onRetry: () => void }
  | { kind: "loading" }
  | { kind: "ready"; shown: number; capped: boolean };

/** One line under the map: an error, loading, empty, cap notice or legend. */
export function MapStatus({
  load,
  filter,
  location,
}: {
  load: MapLoadState;
  filter: HomeMapFilter;
  location: "pending" | "ready" | "denied" | "unavailable";
}) {
  return (
    <>
      {load.kind === "failed" ? (
        <div className={styles.feedback} role="alert">
          <span>지인의 장소를 불러오지 못했어요.</span>
          <button type="button" className="text-link" disabled={load.retrying} onClick={load.onRetry}>
            다시 시도
          </button>
        </div>
      ) : load.kind === "loading" ? (
        <p className={styles.feedback} role="status">지인의 장소를 불러오는 중…</p>
      ) : load.shown === 0 ? (
        <p className={styles.feedback} role="status">{EMPTY[filter]}</p>
      ) : load.capped ? (
        <p className={styles.feedback} role="status">
          이 지역의 장소가 많아 눈여겨볼 {load.shown}곳을 먼저 보여드려요. 지도를 확대하면 더 보여요.
        </p>
      ) : (
        <p className={`${styles.feedback} ${styles.legend}`}>
          <span><b>NEW</b> 최근 {RECENT_DAYS}일 지인 리뷰</span>
          <span><b>HOT</b> 이번 주 인기</span>
          <span><b>OPEN</b> 최근 문을 연 곳</span>
        </p>
      )}
      {location === "denied" && (
        <p className={styles.feedback} role="status">브라우저에서 위치 접근을 허용하면 현재 위치와 거리를 볼 수 있어요.</p>
      )}
      {location === "unavailable" && (
        <p className={styles.feedback} role="status">현재 위치를 확인하지 못했어요.</p>
      )}
    </>
  );
}
