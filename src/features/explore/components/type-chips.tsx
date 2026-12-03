"use client";

import type { Category, Place } from "@/lib/data/types";
import type { ExploreUpdate } from "../curation";

// Type chips narrow an existing result set. Only types present in the
// results are offered, each with its count.
export function TypeChips({
  places,
  types,
  type,
  update,
}: {
  places: Place[];
  types: Category[];
  type?: string;
  update: ExploreUpdate;
}) {
  const present = types
    .map((t) => ({ ...t, count: places.filter((p) => p.primaryType.code === t.code).length }))
    .filter((t) => t.count > 0);
  if (present.length < 2 && !type) return null;
  return (
    <div className="ig-explore-categories explore-type-chips" aria-label="장소 유형으로 좁히기">
      {[{ code: "all", name: "전체", count: places.length }, ...present].map((t) => {
        const active = (type ?? "all") === t.code;
        return (
          <button
            type="button"
            key={t.code}
            aria-pressed={active}
            className={active ? "active" : ""}
            onClick={() => update({ type: t.code === "all" ? null : t.code })}
          >
            {t.name} {t.count}
          </button>
        );
      })}
    </div>
  );
}
