"use client";

import { usePlaceSearch } from "@/features/places/queries";
import type { Schema } from "@/lib/api/types";
import { EmptyState, Loading } from "@/shared/ui/components";
import type { ExploreUpdate } from "../curation";
import { ExplorePlaceCard } from "./explore-place-card";
import { ExploreResultsMap } from "./explore-results-map";
import { TypeChips } from "./type-chips";
import cardStyles from "./explore-place-card.module.css";
import styles from "./explore.module.css";

export function ExploreResults({
  query,
  type,
  types,
  onMap,
  update,
}: {
  query: string;
  type?: string;
  types: Schema["PlaceType"][];
  /** Show the results on a map instead of a list. */
  onMap: boolean;
  update: ExploreUpdate;
}) {
  const results = usePlaceSearch(query, { enabled: !onMap });
  const places = results.data ?? [];
  const shown = places.filter((p) => !type || p.primaryType.code === type);

  // The map runs its own search (scoped to an area), with its own chips.
  if (onMap)
    return (
      <section aria-labelledby="explore-results-heading">
        <div className={styles.resultsHeader}>
          <h2 id="explore-results-heading">‘{query}’ 검색 결과</h2>
          <button type="button" className="text-link" onClick={() => update({ display: null })}>
            목록으로 보기
          </button>
        </div>
        <ExploreResultsMap query={query} type={type} types={types} update={update} />
      </section>
    );
  if (results.isPending) return <Loading />;
  if (results.error)
    return (
      <EmptyState
        title="장소를 불러오지 못했어요"
        description={results.error.message}
        action={
          <button className="button" onClick={() => void results.refetch()}>
            다시 시도
          </button>
        }
      />
    );
  return (
    <section aria-labelledby="explore-results-heading">
      <div className={styles.resultsHeader}>
        <h2 id="explore-results-heading">
          ‘{query}’ 검색 결과 <span>{shown.length}곳</span>
        </h2>
        <button type="button" className="text-link" onClick={() => update({ display: "map" })}>
          지도에서 보기
        </button>
      </div>
      <TypeChips places={places} types={types} type={type} update={update} />
      {shown.length ? (
        <div className={cardStyles.grid}>
          {shown.map((place) => (
            <ExplorePlaceCard key={place.id} place={place} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="검색 결과가 없어요"
          description="다른 이름으로 찾거나 추천 장소를 둘러보세요."
          action={
            <button
              className="button secondary"
              onClick={() => update({ q: null, type: null })}
            >
              둘러보기로 돌아가기
            </button>
          }
        />
      )}
    </section>
  );
}
