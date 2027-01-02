"use client";

import type { ProfileView } from "@/lib/data/types";
import { Avatar } from "@/shared/ui/components";
import { useFollowSuggestions } from "../use-follow-suggestions";
import styles from "./follow-suggestion-row.module.css";

/**
 * 팔로우 추천 above the feed where the side rail is hidden (1150px and
 * narrower): one card per person, swiped sideways. Nothing shows until the
 * suggestions have answered, nor when there is no one to suggest.
 */
export function FollowSuggestionRow({ onProfile }: { onProfile: (profile: ProfileView) => void }) {
  const { available, loaded, error, busyId, follow, retry, followerCount } = useFollowSuggestions();
  if (!error && (!loaded || !available.length)) return null;
  return (
    <section className={styles.row} aria-labelledby="follow-suggestion-row-heading">
      <h2 id="follow-suggestion-row-heading">팔로우 추천</h2>
      {error && (
        <p className={styles.error} role="alert">
          {error}
          <button type="button" className="text-link" onClick={retry}>다시 불러오기</button>
        </p>
      )}
      {available.length > 0 && (
        <ul className={styles.cards}>
          {available.map(({ profile }) => {
            const count = followerCount(profile.id);
            const name = profile.nickname ?? profile.username;
            return (
              <li key={profile.id} className={styles.card}>
                <button type="button" className={styles.person} onClick={() => onProfile(profile)} aria-label={`${name} 프로필 보기`}>
                  <Avatar name={name} photo={profile.photo} large />
                  <strong>{profile.username}</strong>
                  <small>{count != null ? `팔로워 ${count.toLocaleString("ko-KR")}명` : " "}</small>
                </button>
                <button
                  type="button"
                  className={`button ${styles.follow}`}
                  onClick={() => void follow(profile.id)}
                  disabled={!!busyId}
                  aria-label={`${profile.username} 팔로우`}
                >
                  {busyId === profile.id ? "처리 중…" : "팔로우"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
