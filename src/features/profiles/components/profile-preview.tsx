"use client";
import { useUIStore } from "@/shared/ui/provider";

import Link from "next/link";
import { useOtherProfile, useFollowProfile, useProfileCards } from "@/features/profiles/queries";
import type { Schema } from "@/lib/api/types";
import { Modal } from "@/shared/ui/components";
import { ProfilePhoto } from "./profile-photo";
import { ProfileFollowButton } from "./profile-follow-button";
import { PlaceImage } from "@/shared/ui/place-image";

export function ProfilePreview({
  profile,
  onClose,
  onNavigate = onClose,
}: {
  profile: Schema["ProfileSummary"] & Partial<Schema["ProfileInfo"]>;
  onClose: () => void;
  onNavigate?: () => void;
}) {
  const notify = useUIStore((state) => state.notify);
  const cards = useProfileCards(profile.id);
  const personQuery = useOtherProfile(profile.id);
  const followMutation = useFollowProfile();
  const details = personQuery.data;
  const busy = followMutation.isPending;
  const error = (personQuery.error ?? followMutation.error)?.message ?? "";
  const person = details?.profile ?? profile;
  const following = !!details?.viewer?.following;
  async function toggleFollow() {
    if (busy) return;
    try {
      await followMutation.mutateAsync({
        profileId: person.id,
        follow: !following,
      });
      notify(following ? "팔로우를 해제했어요." : "팔로우했어요.");
    } catch {
      /* Displayed below the profile summary. */
    }
  }
  return (
    <Modal title={person.username} onClose={onClose}>
      <div className="friend-profile-preview">
        <ProfilePhoto
          name={person.nickname ?? person.username}
          photo={person.photo}
          summary
        />
        <h2>{person.nickname ?? person.username}</h2>
        <span className="muted">@{person.username}</span>
        {person.bio && <p>{person.bio}</p>}
        <div className="friend-profile-stats">
          <span>
            팔로워 <b>{person.followerCount ?? "—"}</b>
          </span>
          <span>
            팔로잉 <b>{person.followingCount ?? "—"}</b>
          </span>
        </div>
        <div className="profile-preview-actions">
          <ProfileFollowButton
            username={person.username}
            following={following}
            busy={busy}
            loading={!details}
            onToggleFollow={toggleFollow}
          />
          <Link
            className="button secondary"
            href={`/profiles/${encodeURIComponent(person.id)}`}
            onClick={onNavigate}
          >
            프로필 보기
          </Link>
        </div>
      </div>
      {error && (
        <div className="follow-suggestion-feedback" role="alert">
          <p>{error}</p>
          <button
            onClick={() => {
              followMutation.reset();
              void personQuery.refetch();
            }}
          >
            다시 불러오기
          </button>
        </div>
      )}
      <h3>장소 기록</h3>
      {cards.data?.slice(0, 3).map((place) => (
        <Link
          key={place.id}
          href={`/places/${place.id}`}
          className="mini-place-row"
          onClick={onNavigate}
        >
          <PlaceImage src={place.photo?.url} />
          <span>
            <strong>{place.name}</strong>
            <small>{place.primaryType.name} · {place.address}</small>
          </span>
        </Link>
      ))}
    </Modal>
  );
}
