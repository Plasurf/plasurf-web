"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { useFollowingReviewFeed } from "@/features/feed/queries";
import { MapCanvas } from "@/features/places/components/map-canvas";
import { useAreaPlaces, usePlace, type MapArea } from "@/features/places/queries";
import type { Place } from "@/lib/api/types";
import { Loading } from "@/shared/ui/components";
import {
  REASON_BADGE,
  buildHomeMap,
  distanceMeters,
  homeMapFilterParam,
  parseHomeMapFilter,
  recentReviews,
  summaryFromDetail,
  type HomeMapFilter,
} from "../map-places";
import { useMapHighlights } from "../queries";
import { RECENT_DAYS } from "../recent-places";
import { useCurrentLocation } from "../use-current-location";
import { HomePlaceFeed } from "./home-place-feed";
import { MapCardCarousel } from "./map-card-carousel";
import { MapPlaceCard } from "./map-place-card";
import { PlaceFeedScreen } from "./place-feed-screen";
import styles from "./home.module.css";

const mobileQuery = "(max-width: 767px)";
// Wait for the camera to settle before loading a new area.
const AREA_DELAY = 250;
// Zoom level (Kakao: larger is farther) from which plain pins become dots.
const COMPACT_LEVEL = 6;

const FILTERS: { id: HomeMapFilter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "review", label: "지인 새 기록" },
  { id: "trending", label: "인기" },
  { id: "opened", label: "새로 오픈" },
];

function subscribeToViewport(onChange: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isMobileViewport() {
  return window.matchMedia(mobileQuery).matches;
}

function isMobileOnServer() {
  return false;
}

function setFilterParam(filter: HomeMapFilter) {
  const url = new URL(window.location.href);
  const value = homeMapFilterParam(filter);
  if (value) url.searchParams.set("layer", value);
  else url.searchParams.delete("layer");
  // Keep only our own history marker: passing Next's internal state through
  // makes the router treat this as its own navigation and skip the update.
  const placeFeed = window.history.state?.homePlaceFeed;
  window.history.replaceState(placeFeed ? { homePlaceFeed: placeFeed } : null, "", url);
}

export function HomeMap({
  placeFeedId,
  onOpenPlaceFeed,
  onClosePlaceFeed,
}: {
  placeFeedId?: string;
  onOpenPlaceFeed: (id: string) => void;
  onClosePlaceFeed: () => void;
}) {
  const params = useSearchParams();
  const filter = parseHomeMapFilter(params.get("layer"));
  const feed = useFollowingReviewFeed();
  const highlights = useMapHighlights();
  const location = useCurrentLocation();
  const mobile = useSyncExternalStore(subscribeToViewport, isMobileViewport, isMobileOnServer);
  // `previewId` is the pin whose card is showing; `panelId` the place whose
  // full feed is open beside the map on desktop.
  const [previewId, setPreviewId] = useState<string>();
  const [panelId, setPanelId] = useState<string>();
  const [area, setArea] = useState<MapArea>();
  const areaTimer = useRef<number>(undefined);
  const mapHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => window.clearTimeout(areaTimer.current), []);

  const areaPlaces = useAreaPlaces(area, "");
  // One clock per visit keeps the memo stable; day labels don't need ticking.
  const [now] = useState(Date.now);
  const map = useMemo(
    () => buildHomeMap(
      areaPlaces.data?.items ?? [],
      recentReviews(feed.data?.items ?? [], now),
      highlights.data ?? [],
      filter,
      now,
      // Requests use a widened, snapped area for caching; pins, counts and
      // the cap follow what is actually on screen.
      { area, keep: [previewId, placeFeedId, panelId] },
    ),
    [areaPlaces.data, feed.data, highlights.data, filter, now, area, previewId, placeFeedId, panelId],
  );
  const lookup = (id?: string) => (id ? map.all.find((place) => place.id === id) : undefined);
  const preview = lookup(previewId);
  const feedId = placeFeedId ?? panelId;
  const listed = lookup(feedId);
  // A place opened by link may not be on the map yet; read it directly.
  const linked = usePlace(listed ? "" : feedId ?? "");
  const feedPlace = listed ?? (linked.data ? summaryFromDetail(linked.data) : undefined);
  const selected = feedId ?? preview?.id;

  const selectPin = useCallback((id: string) => setPreviewId(id), []);

  function openFeed(id: string) {
    if (mobile) onOpenPlaceFeed(id);
    else setPanelId(id);
  }

  function closeFeed() {
    setPanelId(undefined);
    onClosePlaceFeed();
    if (!mobile) mapHeading.current?.focus({ preventScroll: true });
  }

  const card = (place: Place, onClose?: () => void) => (
    <MapPlaceCard
      place={place}
      reasons={map.reasons.get(place.id) ?? [{ kind: "saved" }]}
      distance={location.position ? distanceMeters(location.position, place.position) : undefined}
      now={now}
      onOpenFeed={() => openFeed(place.id)}
      onClose={onClose}
    />
  );

  const unavailable = linked.isPending && !listed ? (
    <Loading text="장소를 불러오는 중…" />
  ) : (
    <div className={styles.feedback} role="alert">
      <span>장소를 불러오지 못했어요.</span>
      <button type="button" className="text-link" disabled={linked.isFetching} onClick={() => void linked.refetch()}>
        다시 시도
      </button>
    </div>
  );

  const loadFailed = feed.isError || areaPlaces.isError;
  const empty = {
    all: "이 지역에는 표시할 장소가 없어요. 지도를 옮겨 보세요.",
    review: `최근 ${RECENT_DAYS}일 동안 지인이 남긴 새 기록이 없어요.`,
    trending: "지금 인기 있는 장소가 없어요.",
    opened: "최근 새로 문을 연 장소가 없어요.",
  }[filter];

  return (
    <>
      <section className={styles.homeMap} aria-labelledby="home-map-heading">
        <header className={styles.mapHeading}>
          <h1 id="home-map-heading" ref={mapHeading} tabIndex={-1}>주변 지인의 장소</h1>
          <div className={styles.mapFilters} role="group" aria-label="지도에 표시할 장소">
            {/* Always show every chip so the row doesn't shift as the map moves; counts may be 0. */}
            {FILTERS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => {
                  setPreviewId(undefined);
                  setFilterParam(id);
                }}
              >
                {id !== "all" && <span className={styles.chipBadge} aria-hidden="true">{badgeFor(id)}</span>}
                {label}
                <span className={styles.filterCount}>{map.counts[id]}</span>
              </button>
            ))}
          </div>
        </header>
        <div className={styles.mapStage}>
          <div className={styles.mapFrame}>
            <MapCanvas
              places={map.places}
              selected={selected}
              onSelect={({ id }) => selectPin(id)}
              markerBadge={({ id }) => {
                const [primary] = map.reasons.get(id) ?? [];
                return primary ? REASON_BADGE[primary.kind] : undefined;
              }}
              fit={feed.isPending || highlights.isPending ? false : "once"}
              compactFromLevel={COMPACT_LEVEL}
              onIdle={(next) => {
                window.clearTimeout(areaTimer.current);
                areaTimer.current = window.setTimeout(() => setArea(next), AREA_DELAY);
              }}
              currentLocation={{
                position: location.position,
                locating: location.status === "pending",
                onLocate: location.locate,
              }}
            />
          </div>
          {!mobile && feedId ? (
            <aside className={styles.feedOverlay} aria-label="선택한 장소 피드">
              {feedPlace ? (
                <HomePlaceFeed
                  key={feedPlace.id}
                  place={feedPlace}
                  recent={map.reasons.get(feedPlace.id)?.[0]?.kind === "review"}
                  onClose={closeFeed}
                />
              ) : (
                <>
                  <button type="button" className={`icon-button ${styles.closeOverlay}`} aria-label="장소 피드 닫기" onClick={closeFeed}>
                    <X size={19} />
                  </button>
                  {unavailable}
                </>
              )}
            </aside>
          ) : !mobile && preview ? (
            <div className={styles.previewCard}>{card(preview, () => setPreviewId(undefined))}</div>
          ) : null}
          {mobile && preview && !placeFeedId && (
            <div className={styles.previewDock}>
              <MapCardCarousel
                places={map.places}
                selected={preview.id}
                onSelect={selectPin}
                renderCard={(place) => card(place, () => setPreviewId(undefined))}
              />
            </div>
          )}
        </div>
        {loadFailed ? (
          <div className={styles.feedback} role="alert">
            <span>지인의 장소를 불러오지 못했어요.</span>
            <button
              type="button"
              className="text-link"
              disabled={feed.isFetching || areaPlaces.isFetching}
              onClick={() => {
                if (feed.isError) void feed.refetch();
                if (areaPlaces.isError) void areaPlaces.refetch();
              }}
            >
              다시 시도
            </button>
          </div>
        ) : feed.isPending || (filter === "all" && areaPlaces.isPending) ? (
          <p className={styles.feedback} role="status">지인의 장소를 불러오는 중…</p>
        ) : map.places.length === 0 ? (
          <p className={styles.feedback} role="status">{empty}</p>
        ) : map.hidden > 0 || areaPlaces.data?.truncated ? (
          <p className={styles.feedback} role="status">
            이 지역의 장소가 많아 눈여겨볼 {map.places.length}곳을 먼저 보여드려요. 지도를 확대하면 더 보여요.
          </p>
        ) : (
          <p className={`${styles.feedback} ${styles.legend}`}>
            <span><b>NEW</b> 최근 {RECENT_DAYS}일 지인 리뷰</span>
            <span><b>HOT</b> 이번 주 인기</span>
            <span><b>OPEN</b> 최근 문을 연 곳</span>
          </p>
        )}
        {location.status === "denied" && (
          <p className={styles.feedback} role="status">브라우저에서 위치 접근을 허용하면 현재 위치와 거리를 볼 수 있어요.</p>
        )}
        {location.status === "unavailable" && (
          <p className={styles.feedback} role="status">현재 위치를 확인하지 못했어요.</p>
        )}
      </section>
      {mobile && placeFeedId && (
        <PlaceFeedScreen key={placeFeedId} onBack={closeFeed}>
          {feedPlace ? (
            <HomePlaceFeed place={feedPlace} recent={map.reasons.get(feedPlace.id)?.[0]?.kind === "review"} />
          ) : unavailable}
        </PlaceFeedScreen>
      )}
    </>
  );
}

function badgeFor(filter: HomeMapFilter) {
  return filter === "review" ? "NEW" : filter === "trending" ? "HOT" : "OPEN";
}
