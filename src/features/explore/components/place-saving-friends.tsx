"use client";

import { useState } from "react";
import { UsersRound } from "lucide-react";
import type { Schema } from "@/lib/api/types";
import { usePlaceSavers } from "@/features/places/queries";
import { ProfilePreview } from "@/features/profiles/components/profile-preview";
import { Avatar, Loading, Modal } from "@/shared/ui/components";
import styles from "./explore-place-card.module.css";

export function PlaceSavingFriends({
  placeId,
  placeName,
}: {
  placeId: string;
  placeName: string;
}) {
  const query = usePlaceSavers(placeId);
  const people = query.data?.items ?? [];
  const [open, setOpen] = useState(false);
  const [person, setPerson] = useState<Schema["ProfileSummary"]>();

  return (
    <>
      {(people.length > 0 || query.isError) && (
        <button
          type="button"
          className={styles.friends}
          aria-label={`${placeName} 저장한 지인 목록 보기`}
          aria-haspopup="dialog"
          title="저장한 지인 보기"
          onClick={() => setOpen(true)}
        >
          {people.length ? (
            people.slice(0, 3).map((profile, index) => (
              <span className={styles.friendAvatar} key={profile.id}>
                <Avatar
                  name={profile.nickname ?? profile.username}
                  photo={profile.photo}
                  index={index}
                />
              </span>
            ))
          ) : (
            <UsersRound size={20} aria-hidden="true" />
          )}
        </button>
      )}
      {open && !person && (
        <Modal
          title="저장한 지인"
          className={styles.friendsModal}
          onClose={() => setOpen(false)}
        >
          <p className={styles.friendsPlaceName}>{placeName}</p>
          {query.isPending ? (
            <Loading text="저장한 지인을 불러오고 있어요" />
          ) : (
            <ul className={styles.friendsList}>
              {people.map((profile, index) => (
                <li key={profile.id}>
                  <button
                    type="button"
                    className={styles.friendRow}
                    aria-label={`${profile.nickname ?? profile.username} 프로필 보기`}
                    onClick={() => setPerson(profile)}
                  >
                    <Avatar
                      name={profile.nickname ?? profile.username}
                      photo={profile.photo}
                      index={index}
                    />
                    <span>
                      <strong>{profile.nickname ?? profile.username}</strong>
                      <small>@{profile.username}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.isError ? (
            <div className={styles.friendsFeedback} role="alert">
              <p>저장한 지인을 불러오지 못했어요.</p>
              <button
                type="button"
                className="button secondary"
                disabled={query.isFetching}
                onClick={() =>
                  void (query.isFetchNextPageError
                    ? query.fetchNextPage()
                    : query.refetch())
                }
              >
                다시 시도
              </button>
            </div>
          ) : !query.isPending && !people.length ? (
            <p className={styles.friendsEmpty}>아직 저장한 지인이 없어요.</p>
          ) : query.hasNextPage ? (
            <button
              type="button"
              className={`button secondary ${styles.moreFriends}`}
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? "불러오는 중…" : "더 보기"}
            </button>
          ) : null}
        </Modal>
      )}
      {open && person && (
        <ProfilePreview
          profile={person}
          onClose={() => setPerson(undefined)}
        />
      )}
    </>
  );
}
