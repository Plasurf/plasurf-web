"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  Flag,
  Globe,
  LockKeyhole,
  MapPin,
  Pencil,
  Star,
  UsersRound,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { PlaceDetail, Schema } from "@/lib/api/types";
import { descriptions, places } from "@/lib/mock/data";
import { usePlasurf } from "./provider";
import { Avatar, EmptyState, Loading, Modal, SaveButton, TypeIcon } from "./ui";
import { MapCanvas } from "./map-canvas";

export function PlaceDetailScreen({
  id,
  initialTab = "info",
  write = false,
}: {
  id: string;
  initialTab?: string;
  write?: boolean;
}) {
  const { records, patchRecord, notify } = usePlasurf();
  const [detail, setDetail] = useState<PlaceDetail>();
  const [error, setError] = useState("");
  const [tab, setTab] = useState(initialTab);
  const [following, setFollowing] = useState<Schema["RepresentativeRecord"][]>(
    [],
  );
  const [savers, setSavers] = useState<Schema["ProfileSummary"][]>([]);
  const [memo, setMemo] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState("");
  const [review, setReview] = useState("");
  const [options, setOptions] = useState<Schema["PlaceOptions"]>();
  useEffect(() => {
    let active = true;
    setDetail(undefined);
    setError("");
    Promise.all([
      api.place(id),
      api.followingRecords(id),
      api.savedByFollowing(id),
      api.options(),
    ])
      .then(([d, f, s, o]) => {
        if (active) {
          setDetail(d);
          setFollowing(f.items);
          setSavers(s.items);
          setMemo(d.myRecord.memo ?? "");
          setOptions(o);
          if (write) {
            setRating(
              d.myRecord.representativeRecord?.rating?.toString() ?? "",
            );
            setReview(d.myRecord.representativeRecord?.review ?? "");
            setEditing(true);
          }
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, write]);
  const record = records[id] ?? detail?.myRecord;
  async function patch(
    body: Parameters<typeof patchRecord>[1],
    message: string,
  ) {
    setBusy(true);
    try {
      await patchRecord(id, body);
      notify(message);
      return true;
    } catch (e) {
      notify((e as Error).message, true);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <EmptyState
        title="장소를 찾을 수 없어요"
        description={error}
        action={
          <Link href="/" className="button">
            장소 둘러보기
          </Link>
        }
      />
    );
  if (!detail || !record) return <Loading />;
  const place = detail.place;
  const mapPlace = places.find((p) => p.id === id)!;
  function openEditor() {
    setRating(record?.representativeRecord?.rating?.toString() ?? "");
    setReview(record?.representativeRecord?.review ?? "");
    setEditing(true);
  }
  return (
    <div className="detail-page">
      <Link href="/" className="back-link">
        <ChevronLeft size={17} />
        홈으로
      </Link>
      <div className="detail-photo">
        <img src={place.photo?.url} alt={`${place.name} 공간 예시`} />
        <span className="detail-photo-label">
          <TypeIcon type={place.primaryType.code} size={15} />
          {place.primaryType.name}
        </span>
      </div>
      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-title">
            <div>
              <span className="eyebrow">A NEW PLACE TO REMEMBER</span>
              <h1>{place.name}</h1>
            </div>
            <button
              className="icon-button outline"
              aria-label="장소 주소 복사"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(place.address);
                  notify("장소 주소를 복사했어요.");
                } catch {
                  notify("주소를 복사하지 못했어요.", true);
                }
              }}
            >
              <Copy size={18} />
            </button>
          </div>
          <p className="detail-address">
            <MapPin size={17} />
            {place.address}
          </p>
          <div className="detail-save-info">
            <Bookmark size={15} />
            <strong>
              {detail.savedMemberCount -
                (detail.myRecord.saved ? 1 : 0) +
                (record.saved ? 1 : 0)}
              명
            </strong>
            의 취향에 담긴 곳
          </div>
          <p className="detail-description">{descriptions[id]}</p>
          {savers.length > 0 && (
            <div className="savers">
              <div className="stacked-avatars">
                {savers.map((s, i) => (
                  <Avatar
                    key={s.id}
                    name={s.nickname ?? s.username}
                    index={i}
                  />
                ))}
              </div>
              <p>
                <strong>{savers[0].nickname}</strong>님 외 {savers.length - 1}
                명의 지인도 저장했어요.
              </p>
            </div>
          )}
          <div
            className="tab-bar detail-tabs"
            role="tablist"
            aria-label="장소 상세 정보"
          >
            <button
              role="tab"
              aria-selected={tab === "info"}
              className={tab === "info" ? "active" : ""}
              onClick={() => setTab("info")}
            >
              장소 정보
            </button>
            <button
              role="tab"
              aria-selected={tab === "following"}
              className={tab === "following" ? "active" : ""}
              onClick={() => setTab("following")}
            >
              지인의 기록 <span>{following.length}</span>
            </button>
            <button
              role="tab"
              aria-selected={tab === "my"}
              className={tab === "my" ? "active" : ""}
              onClick={() => setTab("my")}
            >
              내 기록
            </button>
          </div>
          {tab === "info" ? (
            <section className="detail-info">
              <h2>어떤 곳인가요?</h2>
              <dl>
                <div>
                  <dt>
                    <TypeIcon type={place.primaryType.code} size={18} />
                    장소 유형
                  </dt>
                  <dd>{place.primaryType.name}</dd>
                </div>
                <div>
                  <dt>
                    <MapPin size={18} />
                    주소
                  </dt>
                  <dd>
                    {place.address}
                    {place.locationDetail && (
                      <small>{place.locationDetail}</small>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>
                    <Check size={18} />
                    운영 상태
                  </dt>
                  <dd>
                    {place.businessStatus === "operating"
                      ? "운영 중"
                      : "운영 종료"}
                  </dd>
                </div>
              </dl>
              <div className="detail-map">
                <MapCanvas places={[mapPlace]} selected={id} simple />
              </div>
              <Link href="/map" className="text-link">
                지도에서 다른 장소도 둘러보기
              </Link>
            </section>
          ) : tab === "following" ? (
            <section className="detail-friends">
              <h2>먼저 다녀온 지인의 이야기</h2>
              {following.length ? (
                following.map((r, i) => (
                  <article className="friend-record" key={r.id}>
                    <div className="record-author">
                      <Avatar
                        name={r.author.nickname ?? r.author.username}
                        index={i}
                      />
                      <div>
                        <strong>
                          {r.author.nickname ?? r.author.username}
                        </strong>
                        <span>@{r.author.username}</span>
                      </div>
                      {r.rating != null && (
                        <span className="record-rating">
                          <Star size={15} fill="currentColor" />
                          {r.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p>{r.review}</p>
                    <small className="muted">
                      {new Date(r.updatedAt).toLocaleDateString("ko-KR", {
                        timeZone: "Asia/Seoul",
                      })}
                    </small>
                  </article>
                ))
              ) : (
                <EmptyState
                  title="아직 지인의 기록이 없어요"
                  description="이 장소의 첫 번째 이야기를 남겨 보세요."
                  action={
                    <button className="button secondary" onClick={openEditor}>
                      내 기록 남기기
                    </button>
                  }
                />
              )}
            </section>
          ) : (
            <section className="own-record-section">
              <div className="section-heading">
                <h2>내가 남긴 대표 기록</h2>
                <button className="text-link" onClick={openEditor}>
                  <Pencil size={15} />
                  {record.representativeRecord ? "수정" : "작성"}
                </button>
              </div>
              {record.representativeRecord ? (
                <article className="friend-record">
                  {record.representativeRecord.rating && (
                    <span className="record-rating">
                      <Star size={16} fill="currentColor" />
                      {record.representativeRecord.rating.toFixed(1)}
                    </span>
                  )}
                  <p>
                    {record.representativeRecord.review ||
                      "별점으로 취향을 남겼어요."}
                  </p>
                  <small className="muted">
                    {new Date(
                      record.representativeRecord.updatedAt,
                    ).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}
                  </small>
                </article>
              ) : (
                <EmptyState
                  title="이곳은 어떤 기억으로 남았나요?"
                  description="별점이나 짧은 이야기로 나만의 경험을 남겨 보세요."
                  action={
                    <button className="button secondary" onClick={openEditor}>
                      대표 기록 남기기
                    </button>
                  }
                />
              )}
            </section>
          )}
        </div>
        <aside className="my-place-panel">
          <span className="eyebrow">MAKE IT YOUR PLACE</span>
          <h2>내 취향에 담아 두기</h2>
          <SaveButton id={id} label />
          <div className="record-field">
            <label>이 장소, 다녀왔나요?</label>
            <div className="visit-options">
              {[
                ["wantToGo", "가고 싶어요"],
                ["visited", "다녀왔어요"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  className={record.visitStatus === value ? "selected" : ""}
                  disabled={busy}
                  aria-pressed={record.visitStatus === value}
                  onClick={() =>
                    patch(
                      {
                        visitStatus:
                          record.visitStatus === value
                            ? null
                            : (value as "wantToGo" | "visited"),
                      },
                      "방문 상태를 변경했어요.",
                    )
                  }
                >
                  {value === "visited" ? (
                    <Check size={15} />
                  ) : (
                    <Flag size={15} />
                  )}
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="record-field">
            <label htmlFor="place-memo">
              나만 보는 메모 <span>선택</span>
            </label>
            <textarea
              id="place-memo"
              value={memo}
              maxLength={500}
              rows={3}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="다음에 올 때 기억하고 싶은 것"
            />
            <div className="field-bottom">
              <small>{memo.length}/500</small>
              <button
                className="text-link"
                onClick={() =>
                  patch({ memo: memo.trim() || null }, "메모를 저장했어요.")
                }
                disabled={busy || memo === (record.memo ?? "")}
              >
                메모 저장
              </button>
            </div>
          </div>
          <div className="record-field">
            <label htmlFor="record-visibility">저장·기록 공개 범위</label>
            <div className="select-wrap">
              <Globe size={16} />
              <select
                id="record-visibility"
                value={record.visibility ?? "public"}
                disabled={busy}
                onChange={(e) =>
                  patch(
                    {
                      visibility: e.target.value as
                        "public" | "private" | "closeFriends",
                    },
                    "공개 범위를 변경했어요.",
                  )
                }
              >
                <option value="public">전체 공개</option>
                <option value="closeFriends">친한 친구</option>
                <option value="private">나만 보기</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>
          {record.saved && (
            <div className="record-field">
              <label>내 지도에 표시할 아이콘</label>
              <div className="icon-options">
                {options?.savedPlaceIcons.map((o) => (
                  <button
                    key={o.code}
                    className={
                      record.savedPlaceIconCode === o.code ? "selected" : ""
                    }
                    aria-label={`${o.label} 아이콘`}
                    aria-pressed={record.savedPlaceIconCode === o.code}
                    disabled={busy}
                    onClick={() =>
                      patch(
                        {
                          savedPlaceIconCode:
                            record.savedPlaceIconCode === o.code
                              ? null
                              : o.code,
                        },
                        "저장 장소 아이콘을 변경했어요.",
                      )
                    }
                  >
                    <TypeIcon type={o.code} size={20} />
                  </button>
                ))}
              </div>
            </div>
          )}
          <button className="button secondary" onClick={openEditor}>
            <Pencil size={16} />
            {record.representativeRecord
              ? "대표 기록 수정하기"
              : "이 장소에 기록 남기기"}
          </button>
          <p className="panel-footnote">
            <LockKeyhole size={12} />
            메모는 언제나 나에게만 보여요.
          </p>
        </aside>
      </div>
      {editing && (
        <Modal
          title={
            record.representativeRecord
              ? "대표 기록 수정하기"
              : "이 장소의 기억 남기기"
          }
          onClose={() => setEditing(false)}
        >
          <p className="muted">{place.name}에서의 경험은 어땠나요?</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await patch(
                {
                  representativeRecord: {
                    rating: rating ? Number(rating) : null,
                    review: review.trim() || null,
                  },
                },
                "대표 기록을 저장했어요.",
              );
              if (ok) {
                setEditing(false);
                setTab("my");
              }
            }}
          >
            <label className="form-field">
              나의 별점{" "}
              <span className="select-wrap">
                <Star size={18} />
                <select
                  aria-label="별점 선택"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                >
                  <option value="">별점 없이 기록</option>
                  {Array.from({ length: 9 }, (_, i) => 1 + i * 0.5).map((v) => (
                    <option key={v} value={v}>
                      {v.toFixed(1)}점
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </span>
            </label>
            <label className="form-field">
              나의 이야기
              <textarea
                rows={6}
                maxLength={2000}
                value={review}
                onChange={(e) => setReview(e.target.value)}
                placeholder="오래 기억하고 싶은 순간을 적어 보세요."
              />
              <small className="char-count">{review.length}/2,000</small>
            </label>
            <p className="form-note">
              <UsersRound size={15} />이 장소에 설정한 공개 범위가 적용돼요.
            </p>
            <div className="modal-actions">
              {record.representativeRecord && (
                <button
                  type="button"
                  className="text-link danger"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await patch(
                        { representativeRecord: null },
                        "대표 기록을 비웠어요.",
                      )
                    )
                      setEditing(false);
                  }}
                >
                  기록 비우기
                </button>
              )}
              <button
                type="button"
                className="button secondary"
                onClick={() => setEditing(false)}
              >
                취소
              </button>
              <button type="submit" className="button" disabled={busy}>
                {busy ? "저장 중…" : "기록 저장"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
