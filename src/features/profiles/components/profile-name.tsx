import styles from "./profile-layout.module.css";

export function ProfileName({ nickname, username }: {
  nickname?: string | null;
  username: string;
}) {
  return (
    <div className={styles.nameLine}>
      <h1>{nickname || username}</h1>
      {nickname && <span className={styles.username}>@{username}</span>}
    </div>
  );
}
