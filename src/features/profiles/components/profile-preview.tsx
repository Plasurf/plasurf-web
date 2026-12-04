"use client";
import { routes } from "@/shared/routes";
import { typeAndAddress } from "@/features/places/location";

import type { ProfileView } from "@/lib/data/types";
import Link from "next/link";
import { useOtherProfile, useProfileCards } from "@/features/profiles/queries";
import { useFollowActions } from "@/features/relationships/use-follow-actions";
import type { ProfileRef } from "@/lib/data/types";
import { Modal } from "@/shared/ui/components";
import { ProfilePhoto } from "./profile-photo";
import { ProfileFollowButton } from "./profile-follow-button";
import { PlaceImage } from "@/shared/ui/place-image";

export function ProfilePreview({
  profile,
  onClose,
  onNavigate = onClose,
}: {
  profile: ProfileRef & Partial<ProfileView>;
  onClose: () => void;
  onNavigate?: () => void;
}) {
  const cards = useProfileCards(profile.id);
  const personQuery = useOtherProfile(profile.id);
  const details = personQuery.data;
  const { blocked, ...followActions } = useFollowActions(profile.id);
  const error = (personQuery.error?.message ?? followActions.error) || "";
  const person = details?.profile ?? profile;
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
        {/* Hidden lists hide their counts too (policy: 저장 수와 관계 수). */}
        {details && details.profile.followerCount !== null && details.profile.followingCount !== null && (
          <div className="friend-profile-stats">
            <span>
              팔로워 <b>{details.profile.followerCount.toLocaleString("ko-KR")}</b>
            </span>
            <span>
              팔로잉 <b>{details.profile.followingCount.toLocaleString("ko-KR")}</b>
            </span>
          </div>
        )}
        <div className="profile-preview-actions">
          {!blocked && (
            <ProfileFollowButton username={person.username} {...followActions} loading={!details || followActions.loading} />
          )}
          <Link
            className="button secondary"
            href={routes.profile(person.id)}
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
          href={routes.place(place.id)}
          className="mini-place-row"
          onClick={onNavigate}
        >
          <PlaceImage src={place.photo?.url} />
          <span>
            <strong>{place.name}</strong>
            <small>{typeAndAddress(place.primaryType.name, place.address)}</small>
          </span>
        </Link>
      ))}
    </Modal>
  );
}
