"use client";

import { MAX_PLACE_QUERY } from "@/lib/data/places";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { usePlaceOptions } from "@/features/places/queries";
import type { CollectionId, ExploreUpdate } from "../curation";
import { ExploreCollection, ExploreCuration } from "./explore-curation";
import { ExploreResults } from "./explore-results";

// Explore answers "where should I go?". With no keyword it curates; a keyword
// switches to search results, shown as a list or on a map.
export function ExploreScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get("q")?.trim() ?? "";
  const types = usePlaceOptions().data?.categories ?? [];
  const requestedType = params.get("type");
  const type = types.find((t) => t.code === requestedType);
  const requestedCollection = params.get("collection");
  const collection: CollectionId | undefined =
    requestedCollection === "following" || requestedCollection === "popular"
      ? requestedCollection
      : undefined;
  const [draft, setDraft] = useState(query);
  // Follow the address when it changes (back/forward, links), keeping typing local.
  const [draftFor, setDraftFor] = useState(query);
  if (draftFor !== query) {
    setDraftFor(query);
    setDraft(query);
  }

  const update: ExploreUpdate = (patch) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    router.replace(`/explore${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return (
    <div className="explore-page">
      <div className="page-title explore-page-title">
        <h1>장소 탐색</h1>
      </div>
      <form
        className="explore-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: draft.trim() || null, collection: null, ...(draft.trim() ? {} : { display: null }) });
        }}
      >
        <Search size={18} />
        <input
          aria-label="검색할 장소 이름"
          placeholder="장소 이름으로 검색"
          value={draft}
          maxLength={MAX_PLACE_QUERY}
          onChange={(e) => setDraft(e.target.value)}
        />
        {draft && (
          <button
            type="button"
            aria-label="검색어 지우기"
            onClick={() => {
              setDraft("");
              update({ q: null, display: null });
            }}
          >
            <X size={17} />
          </button>
        )}
      </form>
      {query ? (
        <ExploreResults
          query={query}
          type={type?.code}
          types={types}
          onMap={params.get("display") === "map"}
          update={update}
        />
      ) : collection || type ? (
        <ExploreCollection collection={collection} type={type} />
      ) : (
        <ExploreCuration types={types} />
      )}
    </div>
  );
}
