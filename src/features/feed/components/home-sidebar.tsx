"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useSuggestedProfiles,
  useFollowProfile,
} from "@/features/profiles/queries";
import type { Schema } from "@/lib/api/types";
import { suggestedProfiles } from "@/lib/mock/suggestions";
import { places } from "@/lib/mock/data";
import { usePlasurf } from "@/shared/session/use-plasurf";
import { Avatar, Modal, SaveButton } from "@/shared/ui/components";

export function HomeSidebar({
  onProfile,
}: {
  onProfile: (profile: Schema["ProfileInfo"]) => void;
}) {
  const { profile, records, notify } = usePlasurf();
  const suggestions = useSuggestedProfiles();
  const followMutation = useFollowProfile();
  const profiles = Object.fromEntries(
    suggestions.flatMap((query) =>
      query.data ? [[query.data.profile.id, query.data]] : [],
    ),
  );
  const loaded = suggestions.every((query) => query.isSuccess);
  const error =
    (suggestions.find((query) => query.error)?.error ?? followMutation.error)
      ?.message ?? "";
  const busyId = followMutation.isPending
    ? followMutation.variables?.profileId
    : undefined;
  const [allOpen, setAllOpen] = useState(false);
  const available = suggestedProfiles.filter(({ profile: candidate }) => {
    const viewer = profiles[candidate.id]?.viewer;
    return viewer && !viewer.following && !viewer.outgoingRequestId;
  });
  const recommendedPlaces = places
    .filter((place) => !records[place.id]?.saved)
    .slice(0, 2);

  async function toggleFollow(id: string) {
    if (followMutation.isPending) return;
    try {
      await followMutation.mutateAsync({ profileId: id, follow: true });
      notify("팔로우했어요.");
    } catch {
      /* The mutation error is shown in the current surface. */
    }
  }
  function recommendation(item: (typeof suggestedProfiles)[number]) {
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
            <small>
              팔로워{" "}
              {(
                profiles[candidate.id]?.profile.followerCount ??
                candidate.followerCount
              ).toLocaleString("ko-KR")}
              명
            </small>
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
          suggestions.forEach((query) => void query.refetch());
        }}
      >
        다시 불러오기
      </button>
    </div>
  ) : null;

  return (
    <>
      <aside className="ig-right-rail" aria-label="내 계정과 추천">
        <div className="ig-current-user">
          <Link href="/profile" aria-label="내 프로필 보기">
            <Avatar name={profile?.nickname ?? "나"} photo={profile?.photo} />
          </Link>
          <Link href="/profile">
            <strong>{profile?.username}</strong>
            <span>{profile?.nickname}</span>
          </Link>
        </div>
        <div className="ig-rail-heading">
          <h2>팔로우 추천</h2>
          {available.length > 3 && (
            <button onClick={() => setAllOpen(true)}>모두 보기</button>
          )}
        </div>
        {feedback}
        {!loaded || !profile ? (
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
        <div className="ig-rail-heading home-places-heading">
          <h2>장소 추천</h2>
          <Link href="/explore">더 보기</Link>
        </div>
        {recommendedPlaces.length ? (
          recommendedPlaces.map((place) => (
            <div className="home-place-recommendation" key={place.id}>
              <Link href={`/places/${place.id}`} className="ig-nearby">
                <img src={place.photo?.url} alt="" />
                <span>
                  <strong>{place.name}</strong>
                  <small>{place.primaryType.name}</small>
                </span>
              </Link>
              <SaveButton id={place.id} />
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
