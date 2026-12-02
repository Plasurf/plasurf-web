"use client";

import { PlaceImage } from "@/shared/ui/place-image";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useExplorePlaces } from "@/features/places/queries";
import { useMyRecords } from "@/features/places/queries";
import { useDiscoveryPlaces } from "@/features/feed/queries";
import { EmptyState, Loading, Modal } from "@/shared/ui/components";

export function PlacePicker({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const collection = useMyRecords("saved");
  const places = useDiscoveryPlaces().data ?? [];
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const search = useExplorePlaces({
    query: submitted ?? "",
    scope: "all",
    enabled: submitted !== null,
  });
  const results = submitted === null ? null : (search.data ?? []);
  const busy = submitted !== null && search.isPending;
  const error = submitted !== null ? (search.error?.message ?? "") : "";
  const saved = collection.data?.items.map(({ place }) => place) ?? [];
  const shown = results ?? (saved.length ? saved : places);
  return (
    <Modal title="어느 장소의 이야기를 남길까요?" onClose={onClose}>
      <p className="muted">장소를 고르고 사진과 글을 남겨보세요.</p>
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
          aria-label="리뷰를 남길 장소 이름 검색"
          placeholder="장소 이름으로 검색"
          value={query}
          maxLength={200}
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
            : "리뷰를 남길 장소를 선택하세요"}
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
              onClick={() => {
                onClose();
                router.push(`/places/${p.id}/review`);
              }}
            >
              <PlaceImage src={p.photo?.url} />
              <span>
                <strong>{p.name}</strong>
                <small>{p.address}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
