import { mockMode } from "@/lib/api/runtime";
import type { Place, Schema } from "@/lib/api/types";
import type { MapHighlight } from "../mock/highlights";
export type { MapHighlight } from "../mock/highlights";
export type ProfileSuggestion = { profile: Schema["ProfileInfo"]; reason?: string };
// Recommendations have no endpoint in the current contract. Swap this provider
// when one exists; screens never import seeds or invent production API paths.
export const discoverySource = {
  async description(id: string): Promise<string> {
    return mockMode ? (await import("../mock/catalog")).descriptions[id] ?? "" : "";
  },
  async profiles(): Promise<ProfileSuggestion[]> {
    return mockMode ? (await import("../mock/suggestions")).suggestedProfiles : [];
  },
  /** New openings and trending places for the home map (no contract endpoint yet). */
  async highlights(): Promise<MapHighlight[]> {
    return mockMode ? (await import("../mock/highlights")).mapHighlights() : [];
  },
  async places(): Promise<Place[]> {
    if (mockMode) return structuredClone((await import("../mock/data")).places);
    return [];
  },
};
