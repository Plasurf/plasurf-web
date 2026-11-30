"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/api/types";
import { places } from "@/lib/mock/data";
import { usePlasurf } from "./provider";
import { EmptyState, Loading, Modal } from "./ui";

export function PlacePicker({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { records } = usePlasurf();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saved = places.filter((p) => records[p.id]?.saved);
  const shown = results ?? (saved.length ? saved : places);
  return (
    <Modal title="새로운 장소 기록" onClose={onClose}>
      <p className="muted">어떤 장소의 이야기를 남기고 싶나요?</p>
      <form
        className="ig-explore-search"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          if (!query.trim()) {
            setResults(null);
            return;
          }
          setBusy(true);
          try {
            setResults((await api.search(query.trim())).items);
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Search size={18} />
        <input
          aria-label="기록할 장소 이름 검색"
          placeholder="장소 이름으로 검색"
          value={query}
          maxLength={200}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="text-link" type="submit">
          검색
        </button>
      </form>
      <p className="ig-picker-caption">
        {results
          ? "검색 결과"
          : saved.length
            ? "내가 저장한 장소"
            : "기록할 장소를 선택하세요"}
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
        <div className="ig-picker-list">
          {shown.map((p) => (
            <button
              key={p.id}
              className="mini-place-row"
              onClick={() => {
                onClose();
                router.push(`/places/${p.id}?tab=my&write=1`);
              }}
            >
              <img src={p.photo?.url} alt="" />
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
