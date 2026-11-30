"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  CheckCircle2,
  Flag,
  MapPin,
  MoreHorizontal,
  Send,
  Star,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { FeedEntry, Schema } from "@/lib/api/types";
import {
  descriptions,
  feed as sampleFeed,
  friends,
  places,
} from "@/lib/mock/data";
import { usePlasurf } from "./provider";
import { Avatar, EmptyState, Loading, Modal, SaveButton } from "./ui";

function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
  });
}

export function SocialFeed({ following = false }: { following?: boolean }) {
  const { profile, records } = usePlasurf();
  const [entries, setEntries] = useState<FeedEntry[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [friend, setFriend] = useState<Schema["ProfileInfo"]>();
  const [story, setStory] = useState<number>();
  useEffect(() => {
    let active = true;
    api
      .feed()
      .then((p) => {
        if (active) setEntries(p.items);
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
  // A local editorial selection is used for discovery; following uses GET /feed.
  const shown = following ? entries : sampleFeed;
  return (
    <div className="ig-home">
      <section
        className="ig-timeline"
        aria-label={following ? "팔로잉의 장소 기록" : "추천 장소 기록"}
      >
        <div className="ig-home-tabs">
          <Link href="/" className={!following ? "active" : ""}>
            추천
          </Link>
          <Link href="/feed" className={following ? "active" : ""}>
            팔로잉
          </Link>
          <span>장소로 이어지는 우리</span>
        </div>
        <div className="ig-stories" aria-label="장소 미리보기">
          <Link href="/profile" className="ig-story own-story">
            <span className="ig-story-ring">
              <Avatar name={profile?.nickname ?? "나"} photo={profile?.photo} />
            </span>
            <span>내 프로필</span>
          </Link>
          {places.map((p, i) => (
            <button className="ig-story" key={p.id} onClick={() => setStory(i)}>
              <span className="ig-story-ring">
                <img src={p.photo?.url} alt="" />
              </span>
              <span>{p.name}</span>
            </button>
          ))}
        </div>
        <div className="ig-posts">
          {following && busy ? (
            <Loading />
          ) : following && error ? (
            <EmptyState title="피드를 불러오지 못했어요" description={error} />
          ) : !shown.length ? (
            <EmptyState
              title="새로운 취향을 만나 보세요"
              description="팔로우한 지인의 기록이 여기에 모여요. 추천 피드에서 먼저 장소를 둘러보세요."
              action={
                <Link href="/" className="button">
                  추천 피드 보기
                </Link>
              }
            />
          ) : (
            shown.map((entry, i) => (
              <SocialPost
                entry={entry}
                key={entry.record.id}
                index={i}
                onAuthor={() =>
                  setFriend(
                    friends.find((f) => f.id === entry.record.author.id),
                  )
                }
              />
            ))
          )}
        </div>
        <div className="ig-feed-end">
          <CheckCircle2 size={42} strokeWidth={1.2} />
          <h2>오늘의 취향을 모두 둘러봤어요</h2>
          <p>다른 장소가 궁금하다면 탐색에서 만나 보세요.</p>
          <Link href="/explore" className="text-link">
            더 많은 장소 둘러보기
          </Link>
        </div>
      </section>
      <aside className="ig-right-rail">
        <div className="ig-current-user">
          <Link href="/profile">
            <Avatar name={profile?.nickname ?? "서퍼"} photo={profile?.photo} />
          </Link>
          <Link href="/profile">
            <strong>{profile?.username}</strong>
            <span>{profile?.nickname ?? "나의 장소 기록"}</span>
          </Link>
          <Link href="/profile" className="text-link">
            내 프로필
          </Link>
        </div>
        <div className="ig-rail-heading">
          <h2>친구들의 취향</h2>
          <Link href="/feed">모두 보기</Link>
        </div>
        {friends.map((f, i) => (
          <button key={f.id} className="ig-person" onClick={() => setFriend(f)}>
            <Avatar name={f.nickname ?? f.username} photo={f.photo} index={i} />
            <span>
              <strong>{f.username}</strong>
              <small>{f.bio}</small>
            </span>
            <em>둘러보기</em>
          </button>
        ))}
        <div className="ig-rail-heading ig-nearby-heading">
          <h2>다음에 가 볼 만한 곳</h2>
          <Link href="/explore">탐색</Link>
        </div>
        {places
          .filter((p) => !records[p.id]?.saved)
          .slice(0, 2)
          .map((p) => (
            <Link key={p.id} href={`/places/${p.id}`} className="ig-nearby">
              <img src={p.photo?.url} alt="" />
              <span>
                <strong>{p.name}</strong>
                <small>{p.primaryType.name} · 성수</small>
              </span>
              <Bookmark size={17} />
            </Link>
          ))}
        <div className="ig-rail-footer">
          <p>발견하고 · 저장하고 · 나누는 취향</p>
          <p>좋아하는 곳들이 모여 나만의 지도가 됩니다.</p>
          <span>© 2026 PLASURF</span>
        </div>
      </aside>
      {friend && (
        <Modal title={friend.username} onClose={() => setFriend(undefined)}>
          <div className="friend-profile-preview">
            <Avatar
              name={friend.nickname ?? friend.username}
              photo={friend.photo}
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
          <h3>장소 기록</h3>
          {sampleFeed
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
      {story !== undefined && (
        <StoryViewer
          index={story}
          onChange={setStory}
          onClose={() => setStory(undefined)}
        />
      )}
    </div>
  );
}

function SocialPost({
  entry,
  index,
  onAuthor,
}: {
  entry: FeedEntry;
  index: number;
  onAuthor: () => void;
}) {
  const { records, patchRecord, notify } = usePlasurf();
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const { place, record } = entry;
  const myRecord = records[place.id];
  const wanted = myRecord?.visitStatus === "wantToGo";
  const review = record.review ?? "";
  async function wantToGo() {
    setBusy(true);
    try {
      await patchRecord(place.id, { visitStatus: wanted ? null : "wantToGo" });
      notify(
        wanted
          ? "가고 싶은 장소 표시를 해제했어요."
          : "가고 싶은 장소로 표시했어요.",
      );
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/places/${place.id}`,
      );
      notify("장소 링크를 복사했어요.");
      setShare(false);
      setMenu(false);
    } catch {
      notify("링크를 복사하지 못했어요.", true);
    }
  }
  return (
    <article className="ig-post">
      <header className="ig-post-header">
        <button className="ig-post-author" onClick={onAuthor}>
          <span className="ig-author-ring">
            <Avatar
              name={record.author.nickname ?? record.author.username}
              photo={record.author.photo}
              index={index}
            />
          </span>
          <span>
            <strong>{record.author.username}</strong>
            <time className="ig-post-date" dateTime={record.updatedAt}>
              {dateLabel(record.updatedAt)}
            </time>
          </span>
        </button>
        <Link
          className="ig-post-place"
          href={`/places/${place.id}`}
          aria-label={`${place.name} 장소 정보 보기`}
          title={place.name}
        >
          <MapPin size={15} />
          <span>{place.name}</span>
        </Link>
        <button
          className="icon-button"
          aria-label={`${place.name} 게시물 메뉴`}
          onClick={() => setMenu(true)}
        >
          <MoreHorizontal size={23} />
        </button>
      </header>
      <Link href={`/places/${place.id}`} className="ig-post-photo">
        <img src={place.photo?.url} alt={`${place.name} 공간 예시`} />
      </Link>
      <div className="ig-post-actions">
        <button
          aria-label={
            wanted ? "가고 싶은 장소 표시 해제" : "가고 싶은 장소로 표시"
          }
          aria-pressed={wanted}
          className={wanted ? "ig-wanted" : ""}
          title={wanted ? "가고 싶은 장소 표시 해제" : "가고 싶어요"}
          onClick={wantToGo}
          disabled={busy}
        >
          <Flag
            size={25}
            fill={wanted ? "currentColor" : "none"}
            strokeWidth={1.8}
          />
        </button>
        <button aria-label="장소 공유" onClick={() => setShare(true)}>
          <Send size={25} strokeWidth={1.8} />
        </button>
        <SaveButton id={place.id} className="ig-save" />
      </div>
      {(review || record.rating !== null) && (
        <div className="ig-post-caption">
          <div className="ig-post-review">
            {review && (
              <p className="ig-caption-copy">
                {expanded || review.length < 95
                  ? review
                  : `${review.slice(0, 95)}…`}
                {!expanded && review.length >= 95 && (
                  <button
                    className="ig-more-text"
                    onClick={() => setExpanded(true)}
                  >
                    더 보기
                  </button>
                )}
              </p>
            )}
            {record.rating !== null && (
              <span
                className="ig-post-rating"
                aria-label={`별점 ${record.rating.toFixed(1)}점`}
              >
                <Star size={13} fill="currentColor" />
                {record.rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
      )}
      {menu && (
        <Modal title="게시물 메뉴" onClose={() => setMenu(false)}>
          <div className="ig-action-list">
            <Link href={`/places/${place.id}`} onClick={() => setMenu(false)}>
              장소 정보 보기
            </Link>
            <button onClick={copy}>장소 링크 복사</button>
            <button onClick={() => setMenu(false)}>취소</button>
          </div>
        </Modal>
      )}
      {share && (
        <Modal title="장소 공유하기" onClose={() => setShare(false)}>
          <div className="ig-share-place">
            <img src={place.photo?.url} alt="" />
            <h3>{place.name}</h3>
            <p>{place.address}</p>
          </div>
          <button className="button full-width" onClick={copy}>
            장소 링크 복사
          </button>
        </Modal>
      )}
    </article>
  );
}

function StoryViewer({
  index,
  onChange,
  onClose,
}: {
  index: number;
  onChange: (index: number) => void;
  onClose: () => void;
}) {
  const place = places[index];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onChange((index + 1) % places.length);
      if (e.key === "ArrowLeft")
        onChange((index - 1 + places.length) % places.length);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, onChange]);
  return (
    <Modal title="장소 미리보기" onClose={onClose}>
      <div className="ig-story-viewer">
        <img
          className="ig-story-background"
          src={place.photo?.url}
          alt={`${place.name} 공간 예시`}
        />
        <div className="ig-story-progress">
          {places.map((p, i) => (
            <span className={i <= index ? "seen" : ""} key={p.id} />
          ))}
        </div>
        <div className="ig-story-top">
          <img src={place.photo?.url} alt="" />
          <strong>plasurf.places</strong>
          <span>장소 미리보기</span>
        </div>
        <div className="ig-story-bottom">
          <span>
            <MapPin size={15} />
            서울, 성수
          </span>
          <h2>{place.name}</h2>
          <p>{descriptions[place.id]}</p>
          <Link
            className="button secondary"
            href={`/places/${place.id}`}
            onClick={onClose}
          >
            장소 자세히 보기
          </Link>
        </div>
      </div>
      <div className="ig-story-controls">
        <button
          onClick={() => onChange((index - 1 + places.length) % places.length)}
        >
          이전 장소
        </button>
        <span>
          {index + 1} / {places.length}
        </span>
        <button onClick={() => onChange((index + 1) % places.length)}>
          다음 장소
        </button>
      </div>
    </Modal>
  );
}
