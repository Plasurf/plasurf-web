"use client";
import { useQuery } from "@tanstack/react-query";
import { useAccountId, usePublicDataReady } from "@/features/auth/queries";
import { snapArea, type MapArea } from "@/features/places/map-area";
import { places } from "@/lib/data/places";
import { keepPreviousInScope } from "@/shared/query/account";
import { keys } from "@/shared/query/keys";

/**
 * NEW·OPEN·HOT inside the map's area. Requests use the widened, snapped area
 * (like the area places), so small pans reuse the cache.
 */
export function useMapHighlights(area: MapArea | undefined) {
  const accountId = useAccountId();
  const ready = usePublicDataReady();
  const bounds = area && snapArea(area).bounds;
  return useQuery({
    queryKey: keys.mapHighlights(accountId, bounds),
    queryFn: () => places.highlights(bounds!),
    enabled: ready && !!bounds,
    placeholderData: keepPreviousInScope(accountId),
    select: (result) => result.items,
  });
}
