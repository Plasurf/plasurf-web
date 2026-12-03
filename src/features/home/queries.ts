"use client";
import { useQuery } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { places } from "@/lib/data/places";
import { keys } from "@/shared/query/keys";

/** New openings and trending places for the home map (local curation). */
export function useMapHighlights() {
  const accountId = useAccountId();
  return useQuery({
    queryKey: [...keys.account(accountId), "map-highlights"],
    queryFn: places.highlights,
    enabled: !!accountId,
  });
}
