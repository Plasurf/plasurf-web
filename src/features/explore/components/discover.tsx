"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, Map, Search, X } from "lucide-react";
import { usePlaceOptions } from "@/features/places/queries";
import { parseCenter, type CollectionId, type ExploreUpdate } from "../curation";
import { ExploreAreaMap } from "./explore-area-map";
import { ExploreCollection, ExploreCuration } from "./explore-curation";
import { ExploreResults } from "./explore-results";

// Explore answers "where should I go?". With no keyword it curates; a keyword
// switches to search results. The map is a separate tool that treats the
// visible area as the condition ("what is around here?").
export function ExploreScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get("q")?.trim() ?? "";
  const types = usePlaceOptions().data?.types ?? [];
  const requestedType = params.get("type");
  const type = types.find((t) => t.code === requestedType);
  const requestedCollection = params.get("collection");
  const collection: CollectionId | undefined =
    requestedCollection === "following" || requestedCollection === "popular"
      ? requestedCollection
      : undefined;
  const map = params.get("display") === "map";
  const center = parseCenter(params.get("at"));
  const [draft, setDraft] = useState(query);

  const update: ExploreUpdate = (patch) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    router.replace(`/explore${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  useEffect(() => {
    setDraft(query);
  }, [query]);

  return (
    <div className="ig-explore">
      <div className="ig-page-title explore-page-title">
        <h1>장소 탐색</h1>
        <div
          className="explore-display-switch"
          role="group"
          aria-label="장소 찾는 방식"
        >
          <button
            type="button"
            aria-pressed={!map}
            onClick={() => update({ display: null, at: null })}
          >
            <LayoutGrid size={16} />
            둘러보기
          </button>
          <button
            type="button"
            aria-pressed={map}
            onClick={() => update({ display: "map", collection: null })}
          >
            <Map size={16} />
            지도
          </button>
        </div>
      </div>
      <form
        className="ig-explore-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: draft.trim() || null, collection: null });
        }}
      >
        <Search size={18} />
        <input
          aria-label="검색할 장소 이름"
          placeholder={map ? "이 지역에서 장소 이름 검색" : "장소 이름으로 검색"}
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
      {map ? (
        <ExploreAreaMap
          query={query}
          type={type?.code}
          types={types}
          center={center}
          update={update}
        />
      ) : query ? (
        <ExploreResults query={query} type={type?.code} types={types} update={update} />
      ) : collection || type ? (
        <ExploreCollection collection={collection} type={type} />
      ) : (
        <ExploreCuration types={types} />
      )}
    </div>
  );
}
