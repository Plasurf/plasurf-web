"use client";

import { useEffect, useRef, useState } from "react";
import { PlacesMap } from "@/features/places/components/places-map";
import { useAreaPlaces, type MapArea } from "@/features/places/queries";
import type { Place, Schema } from "@/lib/api/types";
import type { ExploreUpdate } from "../curation";
import { TypeChips } from "./type-chips";
import styles from "./explore.module.css";

// Compare areas loosely so sub-pixel settling after a search does not
// immediately offer "search this area" again.
const areaKey = (area?: MapArea) =>
  area
    ? Object.values(area.bounds).map((value) => value.toFixed(4)).join()
    : "";

export function ExploreAreaMap({
  query,
  type,
  types,
  center,
  update,
}: {
  query: string;
  type?: string;
  types: Schema["PlaceType"][];
  center?: Place["position"];
  update: ExploreUpdate;
}) {
  const [visible, setVisible] = useState<MapArea>();
  const [searched, setSearched] = useState<MapArea>();
  const [selected, setSelected] = useState<string>();
  // Mirrors `visible` for the keyword effect below, which must not re-run on pans.
  const visibleRef = useRef<MapArea>(undefined);

  // A new keyword searches the area the user is looking at right now.
  useEffect(() => {
    if (visibleRef.current) setSearched(visibleRef.current);
  }, [query]);

  const results = useAreaPlaces(searched, query);
  const places = results.data?.items ?? [];
  const shown = places.filter((p) => !type || p.primaryType.code === type);
  const moved = !!visible && !!searched && areaKey(visible) !== areaKey(searched);
  const label = query ? `이 지역의 ‘${query}’` : "이 지역에서 지인이 저장한 곳";

  return (
    <section aria-label="지도에서 찾기">
      <p className={styles.hint}>
        {query
          ? "지금 보이는 지역에서 가까운 순으로 찾았어요. 지도를 옮기면 다시 찾을 수 있어요."
          : "지도를 움직여 원하는 동네를 고르세요. 검색어를 입력하면 이 지역에서 장소를 찾아요."}
      </p>
      <TypeChips places={places} types={types} type={type} update={update} />
      <PlacesMap
        places={shown}
        selected={selected}
        onSelect={(place) => setSelected(place.id)}
        label={results.isFetching ? `${label} · 찾는 중` : label}
        fit={false}
        initialCenter={center}
        onIdle={(area) => {
          visibleRef.current = area;
          setVisible(area);
          setSearched((current) => current ?? area);
        }}
        onRefresh={moved ? () => setSearched(visible) : undefined}
        refreshLabel="이 지역에서 다시 찾기"
        empty={
          results.isError ? (
            <div className={styles.mapEmpty} role="alert">
              <p>이 지역의 장소를 불러오지 못했어요.</p>
              <button type="button" className="text-link" onClick={() => void results.refetch()}>
                다시 시도
              </button>
            </div>
          ) : results.isPending ? (
            <p className={styles.mapEmpty} role="status">이 지역을 살펴보는 중…</p>
          ) : (
            <p className={styles.mapEmpty} role="status">
              {query
                ? "이 지역에는 일치하는 장소가 없어요. 지도를 옮겨 다시 찾아보세요."
                : "이 지역에는 지인이 저장한 장소가 없어요. 지도를 옮기거나 검색해 보세요."}
            </p>
          )
        }
      />
    </section>
  );
}
