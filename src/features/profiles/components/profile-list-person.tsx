import Link from "next/link";
import type { Schema } from "@/lib/api/types";
import { Avatar } from "@/shared/ui/components";
import styles from "./profile-list-person.module.css";

export function ProfileListPerson({
  profile,
  index,
  own,
  onOpen,
  onNavigate,
}: {
  profile: Schema["ProfileSummary"];
  index: number;
  own: boolean;
  onOpen: () => void;
  onNavigate: () => void;
}) {
  const name = profile.nickname ?? profile.username;
  const content = (
    <>
      <Avatar name={name} photo={profile.photo} index={index} />
      <span>
        <strong>{profile.nickname ?? `@${profile.username}`}</strong>
        {profile.nickname && <small>@{profile.username}</small>}
      </span>
    </>
  );

  return own ? (
    <Link href="/profile" className={styles.person} onClick={onNavigate}>
      {content}
    </Link>
  ) : (
    <button
      type="button"
      className={styles.person}
      aria-label={`${name} 프로필 보기`}
      onClick={onOpen}
    >
      {content}
    </button>
  );
}
