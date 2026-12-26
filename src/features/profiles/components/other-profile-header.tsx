"use client";
import { ProfileSafetyMenu } from "@/features/relationships/components/profile-safety-menu";
import type { useFollowActions } from "@/features/relationships/use-follow-actions";
import type { ConnectionDirection, ProfileView } from "@/lib/data/types";
import { ProfileBio } from "./profile-bio";
import { ProfileFollowButton } from "./profile-follow-button";
import { ProfileName } from "./profile-name";
import { ProfilePhoto } from "./profile-photo";
import layoutStyles from "./profile-layout.module.css";

type FollowActions = Omit<ReturnType<typeof useFollowActions>, "blocked">;

/** Another profile's photo, name, bio, counts, and follow and safety actions. */
export function OtherProfileHeader({ person, placeCount, showCounts, blocked, followActions, onConnections }: {
  person: ProfileView;
  placeCount: number;
  /** Counts show only where the lists may be seen (policy: 저장 수와 관계 수). */
  showCounts: boolean;
  blocked: boolean;
  followActions: FollowActions;
  onConnections: (direction: ConnectionDirection) => void;
}) {
  return (
    <header className="profile-header">
      <ProfilePhoto
        className="profile-avatar"
        name={person.nickname ?? person.username}
        photo={person.photo}
      />
      <div className="profile-details">
        <div className={layoutStyles.identity}>
          <ProfileName nickname={person.nickname} username={person.username} />
        </div>
        {person.bio && <ProfileBio key={person.bio} text={person.bio} />}
        {showCounts && person.followerCount !== null && person.followingCount !== null && <div className="profile-statline">
          <span>
            저장한 장소 <b>{placeCount}</b>
          </span>
          <button type="button" aria-label={`팔로워 ${person.followerCount}명 목록 보기`} aria-haspopup="dialog" onClick={() => onConnections("followers")}>
            팔로워 <b>{person.followerCount.toLocaleString("ko-KR")}</b>
          </button>
          <button type="button" aria-label={`팔로잉 ${person.followingCount}명 목록 보기`} aria-haspopup="dialog" onClick={() => onConnections("following")}>
            팔로잉 <b>{person.followingCount.toLocaleString("ko-KR")}</b>
          </button>
        </div>}
        <div className={layoutStyles.followActions}>
          {!blocked && (
            <ProfileFollowButton username={person.username} {...followActions} loading={followActions.loading} />
          )}
          <ProfileSafetyMenu profile={person} blocked={blocked} />
          {followActions.error && (
            <p className="follow-suggestion-feedback" role="alert">{followActions.error}</p>
          )}
        </div>
      </div>
    </header>
  );
}
