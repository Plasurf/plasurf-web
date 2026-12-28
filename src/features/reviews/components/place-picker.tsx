"use client";

import { MAX_PLACE_QUERY } from "@/lib/data/places";
import { PlaceImage } from "@/shared/ui/place-image";

import { useState } from "react";
import { Search } from "lucide-react";
import { usePlaceSearch } from "@/features/places/queries";
import { useMyRecords } from "@/features/places/queries";
import { useDiscoveryPlaces } from "@/features/feed/queries";
import { EmptyState, Loading, Modal } from "@/shared/ui/components";
import type { Place } from "@/lib/data/types";
import { placeAddressLine } from "@/features/places/location";

export function PlacePicker({ onClose, onSelect, forPost = false }: {
  onClose: () => void;
  onSelect: (place: Place) => void;
  forPost?: boolean;
}) {
  const collection = useMyRecords("saved");
  const places = useDiscoveryPlaces().data ?? [];
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const search = usePlaceSearch(submitted ?? "", { enabled: submitted !== null });
  const results = submitted === null ? null : (search.data ?? []);
  const busy = submitted !== null && search.isPending;
  const error = submitted !== null ? (search.error?.message ?? "") : "";
  const saved = collection.data?.items.map(({ place }) => place) ?? [];
  const shown = results ?? (saved.length ? saved : places);
  return (
    <Modal title={forPost ? "게시글을 남길 장소" : "어느 장소의 이야기를 남길까요?"} onClose={onClose}>
      <form
        className="search-input"
        onSubmit={(e) => {
          e.preventDefault();
          const term = query.trim() || null;
          setSubmitted(term);
          if (term === submitted && term) void search.refetch();
        }}
      >
        <Search size={18} />
        <input
          aria-label="장소 이름 검색"
          placeholder="장소 이름으로 검색"
          value={query}
          maxLength={MAX_PLACE_QUERY}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="text-link" type="submit">
          검색
        </button>
      </form>
      <p className="picker-caption">
        {results
          ? "검색 결과"
          : saved.length
            ? "내가 저장한 장소"
            : "장소를 선택하세요"}
      </p>
      {busy ? (
        <Loading />
      ) : error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : !shown.length ? (
        <EmptyState
          title="장소를 찾지 못했어요"
          description="다른 이름으로 검색해 보세요."
        />
      ) : (
        <div className="picker-list">
          {shown.map((p) => (
            <button
              key={p.id}
              className="mini-place-row"
              type="button"
              onClick={() => onSelect(p)}
            >
              <PlaceImage src={p.photo?.url} />
              <span>
                <strong>{p.name}</strong>
                {placeAddressLine(p) && <small>{placeAddressLine(p)}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
