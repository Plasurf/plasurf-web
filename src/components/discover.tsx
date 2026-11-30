"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, Map, Search, X } from "lucide-react";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/api/types";
import { places, types } from "@/lib/mock/data";
import { usePlasurf } from "./provider";
import { EmptyState, Loading, PlaceCard } from "./ui";
import { SocialFeed } from "./social-feed";
import { PlacesMap } from "./places-map";

export function Discover() {
  const params = useSearchParams();
  return params.get("q")?.trim() ? <ExploreScreen /> : <SocialFeed />;
}

export function ExploreScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const { records } = usePlasurf();
  const query = params.get("q")?.trim() ?? "";
  const requestedType = params.get("type");
  const category = types.some((t) => t.code === requestedType)
    ? requestedType
    : "all";
  const scope =
    params.get("scope") === "saved"
      ? "saved"
      : params.get("scope") === "following"
        ? "following"
        : "all";
  const map = params.get("display") === "map";
  const [draft, setDraft] = useState(query);
  const [results, setResults] = useState<Place[]>([]);
  const [selected, setSelected] = useState<string>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    router.replace(`/explore${next.size ? `?${next}` : ""}`, { scroll: false });
  }
  useEffect(() => {
    setDraft(query);
  }, [query]);
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    const request =
      scope === "saved"
        ? api.records("saved").then((p) => p.items.map((e) => e.place))
        : scope === "following"
          ? api
              .map({
                view: "following",
                limit: 20,
                bounds: {
                  south: 37.53,
                  north: 37.56,
                  west: 127.03,
                  east: 127.07,
                },
              })
              .then((p) => p.items)
          : query
            ? api.search(query).then((p) => p.items)
            : Promise.resolve(places);
    request
      .then((items) => {
        if (active) setResults(items);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [query, scope, records, revision]);
  const shown = results.filter(
    (p) =>
      (category === "all" || p.primaryType.code === category) &&
      (!query || p.name.includes(query)),
  );
  const scopeLabel =
    scope === "saved"
      ? "저장한 장소"
      : scope === "following"
        ? "지인이 모은 장소"
        : "전체 장소";
  return (
    <div className={`ig-explore ${map ? "explore-map-mode" : ""}`}>
      <div className="ig-page-title explore-page-title">
        <h1>장소 탐색</h1>
        <div
          className="explore-display-switch"
          role="group"
          aria-label="장소 표시 방식"
        >
          <button
            type="button"
            aria-pressed={!map}
            onClick={() => update({ display: null })}
          >
            <LayoutGrid size={16} />
            사진
          </button>
          <button
            type="button"
            aria-pressed={map}
            onClick={() => update({ display: "map" })}
          >
            <Map size={16} />
            지도
          </button>
        </div>
      </div>
      <form
        className="ig-explore-search"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: draft.trim() || null });
        }}
      >
        <Search size={18} />
        <input
          aria-label="검색할 장소 이름"
          placeholder="장소 이름으로 검색"
          value={draft}
          maxLength={200}
          onChange={(e) => setDraft(e.target.value)}
        />
        {draft && (
          <button
            type="button"
            aria-label="검색어 지우기"
            onClick={() => {
              setDraft("");
              update({ q: null });
            }}
          >
            <X size={17} />
          </button>
        )}
      </form>
      <div className="explore-filter-row">
        <div className="ig-explore-categories" aria-label="장소 유형">
          {[{ code: "all", name: "전체" }, ...types].map((type) => (
            <button
              type="button"
              key={type.code}
              aria-pressed={category === type.code}
              className={category === type.code ? "active" : ""}
              onClick={() =>
                update({ type: type.code === "all" ? null : type.code })
              }
            >
              {type.name}
            </button>
          ))}
        </div>
        <select
          className="explore-scope"
          aria-label="탐색할 장소 범위"
          value={scope}
          onChange={(e) =>
            update({ scope: e.target.value === "all" ? null : e.target.value })
          }
        >
          <option value="all">전체 장소</option>
          <option value="following">지인이 모은 곳</option>
          <option value="saved">저장한 곳</option>
        </select>
      </div>
      {query && (
        <p className="explore-search-summary">
          ‘{query}’ 검색 결과{!busy && ` ${shown.length}곳`}
        </p>
      )}
      {busy ? (
        <Loading />
      ) : error ? (
        <EmptyState
          title="장소를 불러오지 못했어요"
          description={error}
          action={
            <button
              className="button"
              onClick={() => setRevision((r) => r + 1)}
            >
              다시 시도
            </button>
          }
        />
      ) : !shown.length ? (
        <EmptyState
          title={query ? "검색 결과가 없어요" : "조건에 맞는 장소가 없어요"}
          description={
            scope === "following"
              ? "지인이 모은 장소가 여기에 표시돼요."
              : scope === "saved"
                ? "마음에 드는 장소를 저장해 보세요."
                : "다른 검색어나 장소 유형으로 찾아보세요."
          }
          action={
            <button
              className="button secondary"
              onClick={() => update({ q: null, type: null, scope: null })}
            >
              전체 장소 보기
            </button>
          }
        />
      ) : map ? (
        <PlacesMap
          places={shown}
          selected={selected}
          onSelect={(place) => setSelected(place.id)}
          label={scopeLabel}
          onRefresh={
            scope === "following" ? () => setRevision((r) => r + 1) : undefined
          }
        />
      ) : (
        <div className="place-grid ig-gallery ig-explore-grid">
          {shown.map((place) => (
            <PlaceCard key={place.id} place={place} />
          ))}
        </div>
      )}
    </div>
  );
}
