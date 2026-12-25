"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { useProfileConnections } from "@/features/profiles/queries";
import type { ProfileRef } from "@/lib/data/types";
import { Avatar, Loading } from "@/shared/ui/components";
import { useUIStore } from "@/shared/ui/provider";
import { useBlockedProfiles, useCloseFriends, useSetCloseFriend } from "../queries";
import { BlockConfirm } from "./profile-safety-menu";
import styles from "./relationships.module.css";

function Person({ profile, index }: { profile: ProfileRef; index: number }) {
  const name = profile.nickname ?? profile.username;
  return (
    <span className={styles.person}>
      <Avatar name={name} photo={profile.photo} index={index} />
      <span>
        <strong>{profile.nickname ?? `@${profile.username}`}</strong>
        {profile.nickname && <small>@{profile.username}</small>}
      </span>
    </span>
  );
}

/** Settings: pick close friends among the profiles I follow. */
export function CloseFriendsPanel({ profileId, active }: { profileId: string; active: boolean }) {
  const notify = useUIStore((state) => state.notify);
  const following = useProfileConnections(active ? profileId : "", "following");
  const closeFriends = useCloseFriends(active);
  const toggle = useSetCloseFriend();
  // Everyone with a change on its way: one finishing leaves the others locked.
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const people = following.data?.pages.flatMap((page) => page.items) ?? [];
  const chosen = new Set(closeFriends.data?.map(({ id }) => id));

  async function flip(person: ProfileRef) {
    const closeFriend = !chosen.has(person.id);
    setPending((now) => new Set(now).add(person.id));
    try {
      await toggle.mutateAsync({ profileId: person.id, closeFriend });
      notify(closeFriend ? "친한 친구로 지정했어요." : "친한 친구에서 뺐어요.");
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setPending((now) => {
        const next = new Set(now);
        next.delete(person.id);
        return next;
      });
    }
  }

  if (following.isPending || closeFriends.isPending) return <Loading text="팔로잉 목록을 불러오는 중" />;
  if (following.error || closeFriends.error)
    return <p className="field-error" role="alert">{(following.error ?? closeFriends.error)!.message}</p>;
  return (
    <div className={styles.panel}>
      <p className={styles.note}>
        <b>친한 친구 공개</b>로 남긴 저장과 리뷰는 여기서 고른 사람만 볼 수 있어요. 내가 팔로우하는 사람 중에서 고를 수 있어요.
      </p>
      <p className={styles.count}>친한 친구 {chosen.size}명</p>
      {!people.length ? (
        <p className={styles.empty}>아직 팔로우하는 사람이 없어요.</p>
      ) : (
        <ul className={styles.list}>
          {people.map((person, index) => {
            const on = chosen.has(person.id);
            return (
              <li key={person.id}>
                <Person profile={person} index={index} />
                <button
                  type="button"
                  className={`${styles.toggle} ${on ? styles.on : ""}`}
                  aria-pressed={on}
                  aria-label={`${person.username} 친한 친구${on ? "에서 빼기" : "로 지정"}`}
                  disabled={pending.has(person.id)}
                  onClick={() => void flip(person)}
                >
                  <Star size={15} fill={on ? "currentColor" : "none"} aria-hidden="true" />
                  {on ? "친한 친구" : "지정"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {following.hasNextPage && (
        <button type="button" className="text-link" disabled={following.isFetchingNextPage} onClick={() => void following.fetchNextPage()}>
          더 보기
        </button>
      )}
    </div>
  );
}

/** Settings: the profiles I blocked, each with unblock. */
export function BlockedProfilesPanel({ active }: { active: boolean }) {
  const blocked = useBlockedProfiles(active);
  const [unblocking, setUnblocking] = useState<ProfileRef>();
  if (blocked.isPending) return <Loading text="차단 목록을 불러오는 중" />;
  if (blocked.error) return <p className="field-error" role="alert">{blocked.error.message}</p>;
  const people = blocked.data;
  return (
    <div className={styles.panel}>
      <p className={styles.note}>차단한 사람과는 서로의 게시글·장소 기록·팔로우 목록을 볼 수 없어요. 차단을 해제해도 이전 팔로우는 복구되지 않아요.</p>
      {!people.length ? (
        <p className={styles.empty}>차단한 사람이 없어요.</p>
      ) : (
        <ul className={styles.list}>
          {people.map((person, index) => (
            <li key={person.id}>
              <Person profile={person} index={index} />
              <button type="button" className="button secondary" onClick={() => setUnblocking(person)}>
                차단 해제
              </button>
            </li>
          ))}
        </ul>
      )}
      {unblocking && <BlockConfirm profile={unblocking} blocked onClose={() => setUnblocking(undefined)} />}
    </div>
  );
}
