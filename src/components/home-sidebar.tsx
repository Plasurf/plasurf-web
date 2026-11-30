"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";
import { suggestedProfiles } from "@/lib/mock/suggestions";
import { places } from "@/lib/mock/data";
import { usePlasurf } from "./provider";
import { Avatar, Modal, SaveButton } from "./ui";

export function HomeSidebar({
  onProfile,
}: {
  onProfile: (profile: Schema["ProfileInfo"]) => void;
}) {
  const { profile, records, refresh, notify } = usePlasurf();
  const [profiles, setProfiles] = useState<
    Record<string, Schema["OtherProfile"]>
  >({});
  const [loadedFor, setLoadedFor] = useState<string>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [busyId, setBusyId] = useState<string>();
  const [allOpen, setAllOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    setError("");
    Promise.all(
      suggestedProfiles.map(
        async ({ profile: candidate }) =>
          [candidate.id, await api.otherProfile(candidate.id)] as const,
      ),
    )
      .then((items) => {
        if (active) {
          setProfiles(Object.fromEntries(items));
          setLoadedFor(profile.id);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [profile?.id, profile?.followingCount, retry]);

  const available = suggestedProfiles.filter(({ profile: candidate }) => {
    const viewer = profiles[candidate.id]?.viewer;
    return viewer && !viewer.following && !viewer.outgoingRequestId;
  });
  const recommendedPlaces = places
    .filter((place) => !records[place.id]?.saved)
    .slice(0, 2);

  async function toggleFollow(id: string) {
    if (busyId) return;
    setBusyId(id);
    setError("");
    try {
      const following = profiles[id]?.viewer?.following;
      if (following) await api.unfollow(id);
      else await api.follow(id);
      const updated = await api.otherProfile(id);
      setProfiles((previous) => ({ ...previous, [id]: updated }));
      await refresh();
      notify(following ? "팔로우를 해제했어요." : "팔로우했어요.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(undefined);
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
      <button onClick={() => setRetry((value) => value + 1)}>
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
        {loadedFor !== profile?.id || !profile ? (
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
