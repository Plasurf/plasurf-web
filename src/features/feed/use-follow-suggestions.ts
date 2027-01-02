"use client";

import { useSuggestedProfiles } from "@/features/profiles/queries";
import { useFollow, useRelationships } from "@/features/relationships/queries";
import type { ProfileSuggestion, ProfileView } from "@/lib/data/types";
import { useUIStore } from "@/shared/ui/provider";

/**
 * People to follow, for the feed's side rail and, on narrower screens, the
 * row above the feed: the suggestions I don't follow or block yet, each
 * person's follower count (hidden for private profiles), following one, and
 * retrying whatever failed.
 */
export function useFollowSuggestions() {
  const notify = useUIStore((state) => state.notify);
  const { candidates, profiles: suggestions } = useSuggestedProfiles();
  const suggested = candidates.data ?? [];
  const followMutation = useFollow();
  const relations = useRelationships(suggested.map(({ profile }) => profile.id));
  const profiles: Record<string, ProfileView> = Object.fromEntries(
    suggestions.flatMap((query) => (query.data ? [[query.data.profile.id, query.data.profile]] : [])),
  );
  // Shown once everything has answered: one person failing leaves the others listed.
  const loaded = candidates.isSuccess && suggestions.every((query) => !query.isPending) && relations.settled;
  const error =
    (candidates.error ?? suggestions.find((query) => query.error)?.error ?? relations.error ?? followMutation.error)?.message ?? "";
  const busyId = followMutation.isPending ? followMutation.variables?.profileId : undefined;
  const available: ProfileSuggestion[] = suggested.filter(({ profile }) => {
    const relationship = relations.byId[profile.id];
    return relationship?.follow === "none" && !relationship.blocked;
  });

  async function follow(id: string) {
    if (followMutation.isPending) return;
    try {
      const state = await followMutation.mutateAsync({ profileId: id, follow: true });
      notify(state === "requested" ? "팔로우를 요청했어요. 승인되면 기록을 볼 수 있어요." : "팔로우했어요.");
    } catch {
      /* The mutation error is shown where the suggestions are. */
    }
  }

  function retry() {
    followMutation.reset();
    // Whatever failed: the list itself, a person, or a relationship.
    if (candidates.error) void candidates.refetch();
    suggestions.forEach((query) => query.error && void query.refetch());
    relations.retry();
  }

  /** A private profile's count stays hidden until its lists are visible. */
  const followerCount = (id: string) => profiles[id]?.followerCount ?? null;

  return { available, loaded, error, busyId, follow, retry, followerCount };
}
