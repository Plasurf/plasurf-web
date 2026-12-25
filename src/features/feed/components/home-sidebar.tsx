"use client";
import { routes } from "@/shared/routes";
import type { ProfileView } from "@/lib/data/types";
import { SaveButton } from "@/features/places/components/save-button";
import { useUIStore } from "@/shared/ui/provider";

import { PlaceImage } from "@/shared/ui/place-image";

import { useState } from "react";
import Link from "next/link";
import { useSuggestedProfiles } from "@/features/profiles/queries";
import { useFollow, useRelationships } from "@/features/relationships/queries";
import type { ProfileSuggestion } from "@/lib/data/types";
import { useDiscoveryPlaces } from "../queries";

import { Avatar, Modal } from "@/shared/ui/components";

export function HomeSidebar({
  onProfile,
}: {
  onProfile: (profile: ProfileView) => void;
}) {
  const notify = useUIStore((state) => state.notify);
  const { candidates, profiles: suggestions } = useSuggestedProfiles();
  const places = useDiscoveryPlaces().data ?? [];
  const suggestedProfiles = candidates.data ?? [];
  const followMutation = useFollow();
  const relations = useRelationships(suggestedProfiles.map(({ profile }) => profile.id));
  const profiles = Object.fromEntries(
    suggestions.flatMap((query) =>
      query.data ? [[query.data.profile.id, query.data]] : [],
    ),
  );
  // Shown once everything has answered: one person failing leaves the others listed.
  const loaded = candidates.isSuccess && suggestions.every((query) => !query.isPending) && relations.settled;
  const error =
    (candidates.error ?? suggestions.find((query) => query.error)?.error ?? relations.error ?? followMutation.error)
      ?.message ?? "";
  const busyId = followMutation.isPending
    ? followMutation.variables?.profileId
    : undefined;
  const [allOpen, setAllOpen] = useState(false);
  const available = suggestedProfiles.filter(({ profile: candidate }) => {
    const relationship = relations.byId[candidate.id];
    return relationship?.follow === "none" && !relationship.blocked;
  });
  const recommendedPlaces = places
    // Recommendations leave out my saved places; one saved just now too.
    .filter((place) => !place.savedByMe)
    .slice(0, 2);

  async function toggleFollow(id: string) {
    if (followMutation.isPending) return;
    try {
      const state = await followMutation.mutateAsync({ profileId: id, follow: true });
      notify(state === "requested" ? "팔로우를 요청했어요. 승인되면 기록을 볼 수 있어요." : "팔로우했어요.");
    } catch {
      /* The mutation error is shown in the current surface. */
    }
  }
  function recommendation(item: ProfileSuggestion) {
    const candidate = item.profile;
    return (
      <div className="follow-suggestion" key={candidate.id}>
        <button
          className="follow-suggestion-person"
          onClick={() => {
            setAllOpen(false);
            onProfile(candidate);
          }}
          aria-label={`${candidate.nickname ?? candidate.username} 프로필 보기`}
        >
          <Avatar
            name={candidate.nickname ?? candidate.username}
            photo={candidate.photo}
          />
          <span>
            <strong>{candidate.username}</strong>
            {/* A private profile's count stays hidden until its lists are visible. */}
            {profiles[candidate.id]?.profile.followerCount != null && (
              <small>팔로워 {profiles[candidate.id]!.profile.followerCount!.toLocaleString("ko-KR")}명</small>
            )}
          </span>
        </button>
        <button
          className="follow-suggestion-action"
          onClick={() => toggleFollow(candidate.id)}
          disabled={!!busyId}
          aria-label={`${candidate.username} 팔로우`}
        >
          {busyId === candidate.id ? "처리 중…" : "팔로우"}
        </button>
      </div>
    );
  }

  const feedback = error ? (
    <div className="follow-suggestion-feedback" role="alert">
      <p>{error}</p>
      <button
        onClick={() => {
          followMutation.reset();
          // Whatever failed: the list itself, a person, or a relationship.
          if (candidates.error) void candidates.refetch();
          suggestions.forEach((query) => query.error && void query.refetch());
          relations.retry();
        }}
      >
        다시 불러오기
      </button>
    </div>
  ) : null;

  return (
    <>
      <aside className="feed-rail" aria-label="팔로우와 장소 추천">
        <div className="feed-rail-heading">
          <h2>팔로우 추천</h2>
          {available.length > 3 && (
            <button onClick={() => setAllOpen(true)}>모두 보기</button>
          )}
        </div>
        {feedback}
        {!loaded ? (
          !error && (
            <p className="follow-suggestion-status" role="status">
              불러오는 중…
            </p>
          )
        ) : available.length ? (
          available.slice(0, 3).map(recommendation)
        ) : (
          <p className="follow-suggestion-status">새로운 추천이 없어요.</p>
        )}
        <div className="feed-rail-heading home-places-heading">
          <h2>장소 추천</h2>
          <Link href="/explore">더 보기</Link>
        </div>
        {recommendedPlaces.length ? (
          recommendedPlaces.map((place) => (
            <div className="home-place-recommendation" key={place.id}>
              <Link href={routes.place(place.id)} className="feed-nearby">
                <PlaceImage src={place.photo?.url} />
                <span>
                  <strong>{place.name}</strong>
                  <small>{place.primaryType.name}</small>
                </span>
              </Link>
              <SaveButton id={place.id} savedByMe={place.savedByMe} />
            </div>
          ))
        ) : (
          <p className="follow-suggestion-status">새로운 추천이 없어요.</p>
        )}
      </aside>
      {allOpen && (
        <Modal title="팔로우 추천" onClose={() => setAllOpen(false)}>
          {feedback}
          <div className="follow-suggestion-list">
            {available.length ? (
              available.map(recommendation)
            ) : (
              <p className="follow-suggestion-status">새로운 추천이 없어요.</p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
