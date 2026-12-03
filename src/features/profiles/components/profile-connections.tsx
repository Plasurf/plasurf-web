"use client";
import { isDataError } from "@/lib/data/errors";
import type { ProfileView } from "@/lib/data/types";
import { useMyProfile, useProfileConnections } from "@/features/profiles/queries";
import { useFollow, useRelationship } from "@/features/relationships/queries";

import { useMemo, useState } from "react";
import type { ConnectionDirection, Schema } from "@/lib/api/types";
import { Loading, Modal } from "@/shared/ui/components";
import { ProfileListPerson } from "./profile-list-person";
import { ProfilePreview } from "./profile-preview";
import styles from "./profile-connections.module.css";

export function ProfileConnections({
  profileId,
  direction,
  onClose,
}: {
  profileId: string;
  direction: ConnectionDirection;
  onClose: () => void;
}) {
  const { data: viewer } = useMyProfile();
  const query = useProfileConnections(profileId, direction);
  const current = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const keepRows = direction === "following" && profileId === viewer?.id;
  const [seen, setSeen] = useState<{ source: typeof current; people: typeof current }>();
  const [person, setPerson] = useState<ProfileView>();
  const title = direction === "followers" ? "팔로워" : "팔로잉";
  const restricted = isDataError(query.error, "forbidden");

  if (keepRows && seen?.source !== current) {
    // Preserve row positions while this list is open, even when a refetch drops an unfollowed profile.
    const byId = new Map(seen?.people.map((profile) => [profile.id, profile]));
    for (const profile of current) byId.set(profile.id, profile);
    setSeen({ source: current, people: [...byId.values()] });
  }
  const people = keepRows ? seen?.people ?? current : current;

  if (person)
    return (
      <ProfilePreview
        profile={person}
        onClose={() => setPerson(undefined)}
        onNavigate={onClose}
      />
    );

  return (
    <Modal title={title} className={styles.modal} onClose={onClose}>
      {query.isPending ? (
        <Loading text={`${title} 목록을 불러오고 있어요`} />
      ) : (
        <ul className={styles.list}>
          {people.map((profile, index) => (
            <li key={profile.id} className={styles.row}>
              <ProfileListPerson
                profile={profile}
                index={index}
                own={profile.id === viewer?.id}
                onOpen={() => setPerson(profile)}
                onNavigate={onClose}
              />
              {viewer && profile.id !== viewer.id && (
                <ConnectionFollowAction profile={profile} />
              )}
            </li>
          ))}
        </ul>
      )}
      {query.isError ? (
        <div className={styles.feedback} role="alert">
          <p>{restricted ? "이 목록은 비공개예요." : `${title} 목록을 불러오지 못했어요.`}</p>
          {!restricted && (
            <button
              type="button"
              className="button secondary"
              disabled={query.isFetching}
              onClick={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())}
            >
              다시 시도
            </button>
          )}
        </div>
      ) : !query.isPending && !people.length ? (
        <p className={styles.empty}>
          {direction === "followers" ? "아직 팔로워가 없어요." : "아직 팔로우한 사람이 없어요."}
        </p>
      ) : query.hasNextPage ? (
        <button
          type="button"
          className={`button secondary ${styles.more}`}
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "불러오는 중…" : "더 보기"}
        </button>
      ) : null}
    </Modal>
  );
}

function ConnectionFollowAction({ profile }: { profile: ProfileView }) {
  const relationship = useRelationship(profile.id).data;
  const follow = useFollow();
  if (!relationship || relationship.blocked) return null;

  const following = relationship.follow === "following";
  const label = relationship.follow === "requested" ? "요청됨" : following ? "팔로우 해제" : "팔로우";

  return (
    <>
      <button
        type="button"
        className={styles.followAction}
        aria-label={`${profile.username} ${label}`}
        disabled={follow.isPending || relationship.follow === "requested"}
        onClick={() => follow.mutate({ profileId: profile.id, follow: !following })}
      >
        {follow.isPending ? "처리 중…" : label}
      </button>
      {follow.error && <p className={styles.actionError} role="alert">{follow.error.message}</p>}
    </>
  );
}
