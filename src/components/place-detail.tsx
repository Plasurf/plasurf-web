"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Flag,
  Globe,
  LockKeyhole,
  MapPin,
  PenLine,
  Star,
  Trash2,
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
}: {
  id: string;
  initialTab?: string;
}) {
  const { records, patchRecord, notify } = usePlasurf();
  const [detail, setDetail] = useState<PlaceDetail>();
  const [error, setError] = useState("");
  const [tab, setTab] = useState(initialTab);
  const [following, setFollowing] = useState<Schema["RepresentativeRecord"][]>(
    [],
  );
  const [savers, setSavers] = useState<Schema["ProfileSummary"][]>([]);
  const [options, setOptions] = useState<Schema["PlaceOptions"]>();
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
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
          setOptions(o);
          setMemo(d.myRecord.memo ?? "");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id]);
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
          <Link href="/explore" className="button">
            다른 장소 둘러보기
          </Link>
        }
      />
    );
  if (!detail) return <Loading />;
  const { place } = detail;
  const record = records[id] ?? detail.myRecord;
  const review = record.representativeRecord;
  const mapPlace = places.find((p) => p.id === id)!;
  const reviewLink = `/places/${id}/review`;
  return (
    <div className="place-detail-page">
      <Link className="place-back" href="/explore">
        <ArrowLeft size={16} />
        장소 둘러보기
      </Link>
      <div className="place-introduction">
        <div className="place-cover">
          <img src={place.photo?.url} alt={`${place.name} 공간 예시`} />
        </div>
        <section className="place-overview">
          <span className="place-category">
            <TypeIcon type={place.primaryType.code} size={15} />
            {place.primaryType.name}
            <i />
            서울, 성수
          </span>
          <h1>{place.name}</h1>
          <p className="place-overview-description">{descriptions[id]}</p>
          <button
            className="place-address-copy"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(place.address);
                notify("주소를 복사했어요.");
              } catch {
                notify("주소를 복사하지 못했어요.", true);
              }
            }}
          >
            <MapPin size={15} />
            {place.address}
            <Copy size={13} />
          </button>
          <div className="place-saved-count">
            <Bookmark size={15} />
            <strong>
              {detail.savedMemberCount -
                (detail.myRecord.saved ? 1 : 0) +
                (record.saved ? 1 : 0)}
              명
            </strong>
            의 취향에 담긴 곳
          </div>
          <div className="place-main-actions">
            <Link className="button" href={reviewLink}>
              <PenLine size={17} />
              {review ? "내 리뷰 수정" : "리뷰 남기기"}
            </Link>
            <SaveButton id={id} label className="secondary" />
          </div>
          {savers.length > 0 && (
            <div className="place-friend-savers">
              <div className="stacked-avatars">
                {savers.map((s, i) => (
                  <Avatar
                    name={s.nickname ?? s.username}
                    photo={s.photo}
                    index={i}
                    key={s.id}
                  />
                ))}
              </div>
              <p>
                <strong>{savers[0].nickname}</strong>님도 모아둔 장소예요.
              </p>
            </div>
          )}
        </section>
      </div>
      <div className="place-reading-layout">
        <div className="place-reading-main">
          <div
            className="place-tabs"
            role="tablist"
            aria-label="장소 정보와 리뷰"
          >
            {[
              ["info", "장소 정보"],
              ["following", `지인의 리뷰 ${following.length}`],
              ["my", "내 리뷰"],
            ].map(([key, label]) => (
              <button
                role="tab"
                key={key}
                aria-selected={tab === key}
                className={tab === key ? "active" : ""}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "info" ? (
            <section className="place-information">
              <h2>이 장소를 만나러 가는 길</h2>
              <div className="place-location">
                <MapPin size={20} />
                <div>
                  <strong>{place.address}</strong>
                  {place.locationDetail && <p>{place.locationDetail}</p>}
                  <small>
                    {place.primaryType.name} ·{" "}
                    {place.businessStatus === "operating"
                      ? "운영 중"
                      : "운영 종료"}
                  </small>
                </div>
              </div>
              <div className="place-map-preview">
                <MapCanvas places={[mapPlace]} selected={id} simple />
              </div>
              <Link href="/map" className="text-link">
                다른 장소도 지도에서 보기
                <ArrowUpRight size={14} />
              </Link>
            </section>
          ) : tab === "following" ? (
            <section className="place-review-list">
              <div className="reading-section-heading">
                <h2>지인이 남긴 이야기</h2>
                <Link href={reviewLink} className="text-link">
                  <PenLine size={15} />
                  나도 리뷰 쓰기
                </Link>
              </div>
              {following.length ? (
                following.map((r, i) => (
                  <article className="reading-review" key={r.id}>
                    <div className="reading-review-author">
                      <Avatar
                        name={r.author.nickname ?? r.author.username}
                        photo={r.author.photo}
                        index={i}
                      />
                      <span>
                        <strong>
                          {r.author.nickname ?? r.author.username}
                        </strong>
                        <small>
                          {new Date(r.updatedAt).toLocaleDateString("ko-KR", {
                            timeZone: "Asia/Seoul",
                          })}
                        </small>
                      </span>
                      {r.rating != null && (
                        <span className="review-score">
                          <Star size={15} fill="currentColor" />
                          {r.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p>{r.review || "별점으로 경험을 남겼어요."}</p>
                    {r.photos.length > 0 && (
                      <div className="reading-review-photos">
                        {r.photos.map((p) => (
                          <img
                            key={p.id}
                            src={p.url}
                            alt="리뷰에 첨부된 장소 사진"
                          />
                        ))}
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <EmptyState
                  title="아직 지인의 리뷰가 없어요"
                  description="직접 다녀왔다면 이 장소의 첫 번째 이야기를 남겨보세요."
                  action={
                    <Link href={reviewLink} className="button secondary">
                      리뷰 남기기
                    </Link>
                  }
                />
              )}
            </section>
          ) : (
            <section className="place-review-list">
              <div className="reading-section-heading">
                <h2>나에게 남은 이곳의 기억</h2>
                {review && (
                  <Link href={reviewLink} className="text-link">
                    <PenLine size={15} />
                    수정하기
                  </Link>
                )}
              </div>
              {review ? (
                <article className="reading-review own-review">
                  <div className="reading-review-author">
                    <span className="own-review-symbol">
                      <PenLine size={20} />
                    </span>
                    <span>
                      <strong>내 리뷰</strong>
                      <small>
                        {new Date(review.updatedAt).toLocaleDateString(
                          "ko-KR",
                          { timeZone: "Asia/Seoul" },
                        )}
                      </small>
                    </span>
                    {review.rating != null && (
                      <span className="review-score">
                        <Star size={15} fill="currentColor" />
                        {review.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p>{review.review || "별점으로 경험을 남겼어요."}</p>
                  {review.photos.length > 0 && (
                    <div className="reading-review-photos">
                      {review.photos.map((p) => (
                        <img
                          key={p.id}
                          src={p.url}
                          alt="내 리뷰에 첨부한 장소 사진"
                        />
                      ))}
                    </div>
                  )}
                  <button
                    className="review-delete-link"
                    onClick={() => setDeleting(true)}
                  >
                    <Trash2 size={13} />
                    리뷰 삭제
                  </button>
                </article>
              ) : (
                <EmptyState
                  title="이곳은 어떤 기억으로 남았나요?"
                  description="넓은 작성 화면에서 별점과 이야기를 편하게 남겨보세요."
                  action={
                    <Link href={reviewLink} className="button">
                      <PenLine size={16} />
                      나의 리뷰 쓰기
                    </Link>
                  }
                />
              )}
            </section>
          )}
        </div>
        <aside className="place-tools">
          <div className="place-tools-heading">
            <span className="section-kicker">MY PLACE</span>
            <h2>이곳을 기억하는 나만의 방법</h2>
          </div>
          <button
            className="quick-mobile-toggle"
            aria-expanded={toolsOpen}
            aria-controls="place-tools-fields"
            onClick={() => setToolsOpen((open) => !open)}
          >
            <Bookmark size={18} />
            <span>
              <strong>내 장소 설정</strong>
              <small>개인 메모 · 방문 표시 · 지도 아이콘</small>
            </span>
            <ChevronDown size={18} />
          </button>
          <div
            id="place-tools-fields"
            className={`quick-fields ${toolsOpen ? "open" : ""}`}
          >
            <div className="quick-field">
              <label>방문 표시</label>
              <div className="quick-visit">
                {[
                  ["wantToGo", "가고 싶어요"],
                  ["visited", "다녀왔어요"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    disabled={busy}
                    aria-pressed={record.visitStatus === value}
                    className={record.visitStatus === value ? "selected" : ""}
                    onClick={() =>
                      patch(
                        {
                          visitStatus:
                            record.visitStatus === value
                              ? null
                              : (value as "wantToGo" | "visited"),
                        },
                        "방문 표시를 변경했어요.",
                      )
                    }
                  >
                    {value === "visited" ? (
                      <Check size={15} />
                    ) : (
                      <Flag size={15} />
                    )}{" "}
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="quick-field">
              <label htmlFor="place-memo">
                개인 메모 <span>나만 볼 수 있어요</span>
              </label>
              <textarea
                id="place-memo"
                rows={2}
                maxLength={500}
                value={memo}
                placeholder="다음에 올 때 기억할 것"
                onChange={(e) => setMemo(e.target.value)}
              />
              <div className="quick-memo-footer">
                <small>{memo.length}/500</small>
                <button
                  className="text-link"
                  disabled={busy || memo === (record.memo ?? "")}
                  onClick={() =>
                    patch(
                      { memo: memo.trim() || null },
                      "개인 메모를 저장했어요.",
                    )
                  }
                >
                  메모 저장
                </button>
              </div>
            </div>
            <div className="quick-field">
              <label>지도 아이콘</label>
              {record.saved ? (
                <div className="quick-icons">
                  {options?.savedPlaceIcons.map((o) => (
                    <button
                      key={o.code}
                      aria-label={`${o.label} 아이콘`}
                      aria-pressed={record.savedPlaceIconCode === o.code}
                      className={
                        record.savedPlaceIconCode === o.code ? "selected" : ""
                      }
                      disabled={busy}
                      onClick={() =>
                        patch(
                          {
                            savedPlaceIconCode:
                              record.savedPlaceIconCode === o.code
                                ? null
                                : o.code,
                          },
                          "지도 아이콘을 바꿨어요.",
                        )
                      }
                    >
                      <TypeIcon type={o.code} size={19} />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="quick-helper">
                  장소를 저장하면 아이콘을 고를 수 있어요.
                </p>
              )}
            </div>
            <div className="quick-field">
              <label htmlFor="place-visibility">저장·리뷰 공개 범위</label>
              <div className="select-wrap">
                <Globe size={16} />
                <select
                  id="place-visibility"
                  value={record.visibility ?? "public"}
                  disabled={busy}
                  onChange={(e) =>
                    patch(
                      {
                        visibility: e.target.value as
                          "public" | "private" | "closeFriends",
                      },
                      "공개 범위를 바꿨어요.",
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
            <p className="quick-privacy">
              <LockKeyhole size={12} />
              개인 메모는 공개 범위와 상관없이 나만 볼 수 있어요.
            </p>
          </div>
        </aside>
      </div>
      {deleting && (
        <Modal title="리뷰를 삭제할까요?" onClose={() => setDeleting(false)}>
          <p className="muted">
            리뷰의 별점과 글, 첨부 사진이 사라져요. 장소 저장과 개인 메모, 방문
            표시는 그대로 남아요.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setDeleting(false)}
            >
              취소
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={async () => {
                if (
                  await patch(
                    { representativeRecord: null },
                    "리뷰를 삭제했어요.",
                  )
                )
                  setDeleting(false);
              }}
            >
              리뷰 삭제
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
