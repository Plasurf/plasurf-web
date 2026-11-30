"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";
import { feed } from "@/lib/mock/data";
import { suggestedFeed } from "@/lib/mock/suggestions";
import { usePlasurf } from "./provider";
import { Avatar, Modal } from "./ui";

export function ProfilePreview({
  profile,
  onClose,
}: {
  profile: Schema["ProfileInfo"];
  onClose: () => void;
}) {
  const { refresh, notify } = usePlasurf();
  const [details, setDetails] = useState<Schema["OtherProfile"]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    api
      .otherProfile(profile.id)
      .then((result) => {
        if (active) setDetails(result);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [profile.id, retry]);
  const person = details?.profile ?? profile;
  const following = !!details?.viewer?.following;

  async function toggleFollow() {
    setBusy(true);
    setError("");
    try {
      if (following) await api.unfollow(person.id);
      else await api.follow(person.id);
      setDetails(await api.otherProfile(person.id));
      await refresh();
      notify(following ? "팔로우를 해제했어요." : "팔로우했어요.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={person.username} onClose={onClose}>
      <div className="friend-profile-preview">
        <Avatar
          name={person.nickname ?? person.username}
          photo={person.photo}
          large
        />
        <h2>{person.nickname}</h2>
        <span className="muted">@{person.username}</span>
        <p>{person.bio}</p>
        <div className="friend-profile-stats">
          <span>
            팔로워 <b>{person.followerCount}</b>
          </span>
          <span>
            팔로잉 <b>{person.followingCount}</b>
          </span>
        </div>
        <div className="profile-preview-actions">
          <button
            className={`button ${following ? "secondary" : ""}`}
            onClick={toggleFollow}
            disabled={busy || !details}
            aria-label={`${person.username} ${following ? "팔로우 해제" : "팔로우"}`}
          >
            {busy
              ? "처리 중…"
              : !details
                ? "불러오는 중…"
                : following
                  ? "팔로잉"
                  : "팔로우"}
          </button>
          <Link
            className="button secondary"
            href={`/profiles/${encodeURIComponent(person.id)}`}
            onClick={onClose}
          >
            프로필 보기
          </Link>
        </div>
      </div>
      {error && (
        <div className="follow-suggestion-feedback" role="alert">
          <p>{error}</p>
          <button onClick={() => setRetry((value) => value + 1)}>
            다시 불러오기
          </button>
        </div>
      )}
      <h3>장소 기록</h3>
      {[...feed, ...suggestedFeed]
        .filter((entry) => entry.record.author.id === person.id)
        .map((entry) => (
          <Link
            key={entry.record.id}
            href={`/places/${entry.place.id}`}
            className="mini-place-row"
            onClick={onClose}
          >
            <img src={entry.place.photo?.url} alt="" />
            <span>
              <strong>{entry.place.name}</strong>
              <small>{entry.record.review}</small>
            </span>
          </Link>
        ))}
    </Modal>
  );
}
