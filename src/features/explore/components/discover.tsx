"use client";

import { MAX_PLACE_QUERY } from "@/lib/data/places";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { useAccountId } from "@/features/auth/queries";
import { usePlaceOptions } from "@/features/places/queries";
import { EmptyState, Loading, LoadError } from "@/shared/ui/components";
import type { CollectionId, ExploreUpdate } from "../curation";
import { ExploreCollection, ExploreCuration } from "./explore-curation";
import { ExploreResults } from "./explore-results";

// Explore answers "where should I go?". With no keyword it curates; a keyword
// switches to search results, shown as a list or on a map.
export function ExploreScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get("q")?.trim() ?? "";
  const options = usePlaceOptions();
  const types = options.data?.categories ?? [];
  const requestedType = params.get("type");
  const type = types.find((t) => t.code === requestedType);
  // A ?type= that is not (yet) one of the categories: wait, retry or say so, never fall back silently.
  const typeIssue = requestedType && !type ? (options.isPending ? "loading" : options.error ? "error" : "missing") : null;
  const retry = () => void options.refetch();
  // Recommendations are a member's: a guest on that address sees the first screen.
  const member = !!useAccountId();
  const requestedCollection = params.get("collection");
  const collection: CollectionId | undefined = member && requestedCollection === "recommended" ? requestedCollection : undefined;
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
          // A new search starts from all of its results: the type chips narrow those, not the next search.
          update({ q: draft.trim() || null, collection: null, type: null, ...(draft.trim() ? {} : { display: null }) });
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
      {typeIssue === "loading" ? (
        <Loading text="장소 유형을 불러오고 있어요" />
      ) : typeIssue === "error" ? (
        <LoadError title="장소 유형을 불러오지 못했어요" message={options.error!.message} retrying={options.isFetching} onRetry={retry} />
      ) : typeIssue === "missing" ? (
        <EmptyState
          title="찾을 수 없는 장소 유형이에요"
          description="없어졌거나 바뀐 유형이에요. 다른 유형을 골라 보세요."
          action={<button className="button" onClick={() => update({ type: null })}>모든 유형 보기</button>}
        />
      ) : query ? (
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
        <>
          {options.error && (
            <LoadError title="장소 유형을 불러오지 못했어요" message={options.error.message} retrying={options.isFetching} onRetry={retry} />
          )}
          <ExploreCuration types={types} />
        </>
      )}
    </div>
  );
}
