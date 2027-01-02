"use client";
import { routes } from "@/shared/routes";
import type { ProfileView } from "@/lib/data/types";
import { SaveButton } from "@/features/places/components/save-button";

import { PlaceImage } from "@/shared/ui/place-image";

import { useState } from "react";
import Link from "next/link";
import { useFollowSuggestions } from "../use-follow-suggestions";
import type { ProfileSuggestion } from "@/lib/data/types";
import { useDiscoveryPlaces } from "../queries";

import { Avatar, Modal } from "@/shared/ui/components";

export function HomeSidebar({
  onProfile,
}: {
  onProfile: (profile: ProfileView) => void;
}) {
  const { available, loaded, error, busyId, follow, retry, followerCount } = useFollowSuggestions();
  const places = useDiscoveryPlaces().data ?? [];
  const [allOpen, setAllOpen] = useState(false);
  const recommendedPlaces = places
    // Recommendations leave out my saved places; one saved just now too.
    .filter((place) => !place.savedByMe)
    .slice(0, 2);

  function recommendation(item: ProfileSuggestion) {
    const candidate = item.profile;
    const count = followerCount(candidate.id);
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
            {count != null && <small>팔로워 {count.toLocaleString("ko-KR")}명</small>}
          </span>
        </button>
        <button
          className="follow-suggestion-action"
          onClick={() => void follow(candidate.id)}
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
      <button onClick={retry}>다시 불러오기</button>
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
