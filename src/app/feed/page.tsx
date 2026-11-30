"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, MapPin, Sparkles, Star, UsersRound } from "lucide-react";
import { api } from "@/lib/api/client";
import type { FeedEntry, Schema } from "@/lib/api/types";
import { friends } from "@/lib/mock/data";
import {
  Avatar,
  EmptyState,
  Loading,
  Modal,
  SaveButton,
} from "@/components/ui";

export default function FeedPage() {
  const [items, setItems] = useState<FeedEntry[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [friend, setFriend] = useState<Schema["ProfileInfo"]>();
  useEffect(() => {
    let active = true;
    api
      .feed()
      .then((p) => {
        if (active) setItems(p.items);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PLACES THROUGH YOUR PEOPLE</span>
          <h1>
            지인의 발견<span className="heading-dot">.</span>
          </h1>
          <p>믿고 보는 취향, 함께 나누는 좋은 장소.</p>
        </div>
        <span className="soft-label">
          <UsersRound size={15} />
          팔로잉의 기록
        </span>
      </div>
      <div className="feed-layout">
        <div className="feed-list">
          {busy ? (
            <Loading />
          ) : error ? (
            <EmptyState title="피드를 불러오지 못했어요" description={error} />
          ) : !items.length ? (
            <EmptyState
              title="아직 지인의 발견이 없어요"
              description="팔로우한 지인의 장소 기록이 여기에 모여요. 먼저 나의 취향에 맞는 장소를 찾아보세요."
              action={
                <Link href="/" className="button secondary">
                  장소 둘러보기
                </Link>
              }
            />
          ) : (
            items.map((entry, i) => (
              <article className="feed-card" key={entry.record.id}>
                <div className="feed-card-top">
                  <button
                    className="author-button"
                    onClick={() =>
                      setFriend(
                        friends.find((f) => f.id === entry.record.author.id),
                      )
                    }
                  >
                    <Avatar
                      name={
                        entry.record.author.nickname ??
                        entry.record.author.username
                      }
                      index={i}
                    />
                    <span>
                      <strong>
                        {entry.record.author.nickname ??
                          entry.record.author.username}
                      </strong>
                      <small>@{entry.record.author.username}</small>
                    </span>
                  </button>
                  <time dateTime={entry.record.updatedAt}>
                    {new Date(entry.record.updatedAt).toLocaleDateString(
                      "ko-KR",
                      { timeZone: "Asia/Seoul", month: "long", day: "numeric" },
                    )}
                  </time>
                </div>
                <Link href={`/places/${entry.place.id}`} className="feed-photo">
                  <img
                    src={entry.place.photo?.url}
                    alt={`${entry.place.name} 공간 예시`}
                  />
                  <span>
                    <MapPin size={14} />
                    {entry.place.name}
                  </span>
                </Link>
                <div className="feed-card-body">
                  <div className="feed-place-title">
                    <Link href={`/places/${entry.place.id}`}>
                      <h2>{entry.place.name}</h2>
                      <small>
                        {entry.place.primaryType.name} ·{" "}
                        {entry.place.address.split(" ").slice(0, 2).join(" ")}
                      </small>
                    </Link>
                    {entry.record.rating && (
                      <span className="record-rating">
                        <Star size={16} fill="currentColor" />
                        {entry.record.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p>{entry.record.review}</p>
                  <div className="feed-card-bottom">
                    <span>
                      <Bookmark size={14} />
                      {entry.place.savedMemberCount}명이 저장한 장소
                    </span>
                    <SaveButton id={entry.place.id} label className="small" />
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
        <aside className="feed-aside">
          <div className="feed-intro">
            <Sparkles size={28} />
            <h2>
              취향은,
              <br />
              함께 넓어지는 것.
            </h2>
            <p>
              지인의 진솔한 기록 속에서
              <br />
              나의 다음 장소를 찾아보세요.
            </p>
            <div className="intro-flower">✳</div>
          </div>
          <div className="people-card">
            <h3>함께 둘러보는 사람들</h3>
            {friends.map((f, i) => (
              <button
                key={f.id}
                className="person-row"
                onClick={() => setFriend(f)}
              >
                <Avatar name={f.nickname ?? f.username} index={i} />
                <span>
                  <strong>{f.nickname}</strong>
                  <small>@{f.username}</small>
                </span>
                <UsersRound size={16} />
              </button>
            ))}
          </div>
        </aside>
      </div>
      {friend && (
        <Modal title="지인의 취향" onClose={() => setFriend(undefined)}>
          <div className="friend-profile-preview">
            <Avatar
              name={friend.nickname ?? friend.username}
              index={friends.findIndex((f) => f.id === friend.id)}
              large
            />
            <h2>{friend.nickname}</h2>
            <span className="muted">@{friend.username}</span>
            <p>{friend.bio}</p>
            <div className="friend-profile-stats">
              <span>
                팔로워 <b>{friend.followerCount}</b>
              </span>
              <span>
                팔로잉 <b>{friend.followingCount}</b>
              </span>
            </div>
          </div>
          <h3>최근 장소 기록</h3>
          {items
            .filter((f) => f.record.author.id === friend.id)
            .map((f) => (
              <Link
                key={f.place.id}
                href={`/places/${f.place.id}`}
                className="mini-place-row"
                onClick={() => setFriend(undefined)}
              >
                <img src={f.place.photo?.url} alt="" />
                <span>
                  <strong>{f.place.name}</strong>
                  <small>{f.record.review}</small>
                </span>
              </Link>
            ))}
        </Modal>
      )}
    </div>
  );
}
