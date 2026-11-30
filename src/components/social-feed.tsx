"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bookmark,
  Compass,
  MapPin,
  PenLine,
  Star,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { FeedEntry, Schema } from "@/lib/api/types";
import { feed as sampleFeed, friends, places, types } from "@/lib/mock/data";
import { usePlasurf } from "./provider";
import { Avatar, EmptyState, Loading, Modal, SaveButton, TypeIcon } from "./ui";
import { PlacePicker } from "./place-picker";

export function SocialFeed({ following = false }: { following?: boolean }) {
  const { profile, records } = usePlasurf();
  const [items, setItems] = useState<FeedEntry[]>([]);
  const [busy, setBusy] = useState(following);
  const [error, setError] = useState("");
  const [friend, setFriend] = useState<Schema["ProfileInfo"]>();
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    if (!following) return;
    let active = true;
    setBusy(true);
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
  }, [following]);
  const shown = following ? items : sampleFeed;
  const saved = places.filter((p) => records[p.id]?.saved);
  const nextPlaces = saved
    .filter((p) => records[p.id]?.visitStatus !== "visited")
    .slice(0, 3);
  return (
    <div className="journal-page">
      <div className="discover-heading">
        <div>
          <span className="section-kicker">
            {following
              ? "FROM PEOPLE YOU KNOW"
              : "A PLACE FOR YOUR NEXT CHAPTER"}
          </span>
          <h1>
            {following ? (
              "좋아하는 사람들의, 좋아하는 곳."
            ) : (
              <>
                마음에 남을,
                <br className="mobile-break" /> 다음 장소.
              </>
            )}
          </h1>
          <p>
            {following
              ? "지인이 먼저 다녀온 곳에서 나의 다음 발걸음을 찾아보세요."
              : "잠깐 머물고 오래 기억할 곳들을 천천히 둘러보세요."}
          </p>
        </div>
        <Link href="/map" className="neighborhood-link">
          <MapPin size={17} />
          서울, 성수
          <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="discovery-categories">
        <Link href="/explore">
          <Compass size={18} />
          <span>모든 장소</span>
        </Link>
        {types.map((t) => (
          <Link key={t.code} href={`/explore?type=${t.code}`}>
            <TypeIcon type={t.code} size={18} />
            <span>{t.name}</span>
          </Link>
        ))}
      </div>
      <div className="journal-layout">
        <section className="journal-main">
          <div className="journal-section-title">
            <h2>{following ? "지인의 새로운 리뷰" : "이야기가 있는 장소"}</h2>
            <span>{shown.length}개의 발견</span>
          </div>
          {busy ? (
            <Loading />
          ) : error ? (
            <EmptyState title="기록을 불러오지 못했어요" description={error} />
          ) : shown.length ? (
            <div className="journal-feed-grid">
              {shown.map((entry) => (
                <article className="place-note" key={entry.record.id}>
                  <div className="place-note-image">
                    <Link
                      href={`/places/${entry.place.id}`}
                      aria-label={`${entry.place.name} 상세 보기`}
                    >
                      <img
                        src={entry.place.photo?.url}
                        alt={`${entry.place.name} 공간 예시`}
                      />
                    </Link>
                    <span className="photo-type">
                      <TypeIcon type={entry.place.primaryType.code} size={13} />
                      {entry.place.primaryType.name}
                    </span>
                    <SaveButton id={entry.place.id} />
                  </div>
                  <div className="place-note-body">
                    <span className="place-note-neighborhood">서울 · 성수</span>
                    <div className="place-note-title">
                      <Link href={`/places/${entry.place.id}`}>
                        <h3>{entry.place.name}</h3>
                      </Link>
                      {entry.record.rating != null && (
                        <span>
                          <Star size={14} fill="currentColor" />
                          {entry.record.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="place-note-review">{entry.record.review}</p>
                    <div className="place-note-author">
                      <button
                        onClick={() =>
                          setFriend(
                            friends.find(
                              (f) => f.id === entry.record.author.id,
                            ),
                          )
                        }
                      >
                        <Avatar
                          name={
                            entry.record.author.nickname ??
                            entry.record.author.username
                          }
                          photo={entry.record.author.photo}
                        />
                        <span>
                          <strong>
                            {entry.record.author.nickname ??
                              entry.record.author.username}
                          </strong>
                          의 장소 이야기
                        </span>
                      </button>
                      <Link
                        href={`/places/${entry.place.id}?tab=following`}
                        aria-label={`${entry.place.name} 리뷰 읽기`}
                      >
                        <ArrowUpRight size={18} />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
              <button
                className="review-invitation"
                onClick={() => setWriting(true)}
              >
                <span className="invitation-icon">
                  <PenLine size={29} />
                </span>
                <span className="section-kicker">YOUR OWN CHAPTER</span>
                <h3>
                  당신에게 남은
                  <br />
                  장소의 이야기는 뭔가요?
                </h3>
                <p>
                  한 줄의 기록이 누군가에게는
                  <br />
                  다음에 가고 싶은 이유가 되니까요.
                </p>
                <span className="invitation-action">
                  나의 리뷰 남기기
                  <PenLine size={15} />
                </span>
              </button>
            </div>
          ) : (
            <EmptyState
              title="아직 지인의 리뷰가 없어요"
              description="발견 페이지에서 취향에 맞는 장소를 먼저 찾아보세요."
              action={
                <Link href="/" className="button secondary">
                  장소 발견하기
                </Link>
              }
            />
          )}
        </section>
        <aside className="my-shelf">
          <div className="shelf-heading">
            <span className="shelf-icon">
              <Bookmark size={20} />
            </span>
            <div>
              <span>차곡차곡 모으는 취향</span>
              <h2>{profile?.nickname || profile?.username}님의 장소</h2>
            </div>
          </div>
          <div className="shelf-stats">
            <Link href="/saved">
              <strong>{saved.length}</strong>
              <span>저장한 곳</span>
            </Link>
            <Link href="/saved?view=recorded">
              <strong>
                {
                  Object.values(records).filter((r) => r.representativeRecord)
                    .length
                }
              </strong>
              <span>남긴 리뷰</span>
            </Link>
          </div>
          <div className="shelf-section-label">
            <h3>다음에 가 볼 곳</h3>
            <Link href="/saved">전체 보기</Link>
          </div>
          {nextPlaces.length ? (
            nextPlaces.map((p) => (
              <Link className="shelf-place" href={`/places/${p.id}`} key={p.id}>
                <img src={p.photo?.url} alt="" />
                <span>
                  <strong>{p.name}</strong>
                  <small>{p.primaryType.name} · 성수</small>
                </span>
              </Link>
            ))
          ) : (
            <p className="shelf-empty">
              마음에 드는 장소의 저장 버튼을 눌러 나의 다음 목적지를 모아보세요.
            </p>
          )}
          <div className="shelf-note">
            <span>나만의 지도를 만드는 중</span>
            <p>
              좋아하는 곳이 하나씩 쌓이면,
              <br />
              일상의 반경도 조금씩 넓어져요.
            </p>
            <Link href="/map">
              내 장소 지도 보기
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </aside>
      </div>
      {writing && <PlacePicker onClose={() => setWriting(false)} />}{" "}
      {friend && (
        <Modal
          title={`${friend.nickname ?? friend.username}님의 취향`}
          onClose={() => setFriend(undefined)}
        >
          <div className="friend-profile-preview">
            <Avatar
              name={friend.nickname ?? friend.username}
              photo={friend.photo}
              large
            />
            <h2>{friend.nickname}</h2>
            <span className="muted">@{friend.username}</span>
            <p>{friend.bio}</p>
          </div>
          {sampleFeed
            .filter((f) => f.record.author.id === friend.id)
            .map((f) => (
              <Link
                key={f.record.id}
                href={`/places/${f.place.id}?tab=following`}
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
