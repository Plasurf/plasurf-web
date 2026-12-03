"use client";

import { useState } from "react";
import { snapArea, type MapArea } from "@/features/places/map-area";
import { useAreaPlaces, usePlaceSearch } from "@/features/places/queries";
import type { Place } from "@/lib/data/types";

const areaKey = (area: MapArea) => JSON.stringify(snapArea(area).bounds);
let nextSearchId = 0;

/**
 * Where a new keyword starts: `true` in the visible area (the map is around
 * the user), `false` everywhere (no location; the map shows the whole country),
 * `"wait"` while the starting view isn't settled yet.
 */
export type SearchStart = boolean | "wait";

// Search results on a map. Every search has one scope: the area it was run in
// (nearest first) or everywhere (relevance order). "이 지역에서 다시 찾기"
// re-runs it in the visible area; moving the map offers that again.
export function useMapSearch(query: string, visible: MapArea | undefined, start: SearchStart) {
  const [scoped, setScoped] = useState<{ query: string; area?: MapArea; id: number }>();
  // A new keyword takes its scope once the starting view is known. The area
  // is frozen here: panning afterwards doesn't change the results.
  if (query && scoped?.query !== query && start !== "wait" && (!start || visible)) {
    setScoped({ query, area: start ? visible : undefined, id: ++nextSearchId });
  }
  const current = scoped?.query === query ? scoped : undefined;
  const area = current?.area;
  const everywhere = usePlaceSearch(query, { enabled: !!current && !area });
  const here = useAreaPlaces(current && area ? area : undefined, query);
  const active = area ? here : everywhere;
  const results: Place[] = !current ? [] : (area ? here.data?.items : everywhere.data) ?? [];

  return {
    results,
    /** "all": name search everywhere; "area": within the searched area. */
    scope: area ? ("area" as const) : ("all" as const),
    /** Changes with every search run (new keyword, here, everywhere). */
    id: current?.id,
    pending: !!query && (!current || active.isPending),
    error: !!current && active.isError,
    retrying: active.isFetching,
    retry: () => void active.refetch(),
    truncated: !!area && !!here.data?.truncated,
    /** The visible area differs from what was searched. */
    canSearchHere: !!current && !!visible && (!area || areaKey(visible) !== areaKey(area)),
    searchHere: () => {
      if (visible) setScoped({ query, area: visible, id: ++nextSearchId });
    },
    searchEverywhere: () => setScoped({ query, id: ++nextSearchId }),
  };
}
