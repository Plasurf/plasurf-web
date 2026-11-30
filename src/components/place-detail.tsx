"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  Flag,
  Globe,
  LockKeyhole,
  MapPin,
  PenLine,
  Star,
  UsersRound,
  X,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { PlaceDetail, RecordPatch, Schema } from "@/lib/api/types";
import { descriptions, places } from "@/lib/mock/data";
import { usePlasurf } from "./provider";
import { Avatar, EmptyState, Loading, Modal, SaveButton, TypeIcon } from "./ui";
import { MapCanvas } from "./map-canvas";
import { ReviewViewer } from "./review-viewer";

type Editor = "memo" | "icon" | "visit" | "visibility";
const visibilityOptions = [
  { value: "public", label: "전체 공개", icon: Globe },
  { value: "closeFriends", label: "친한 친구", icon: UsersRound },
  { value: "private", label: "나만 보기", icon: LockKeyhole },
] as const;
const visitOptions = [
  { value: "wantToGo", label: "가고 싶어요", icon: Flag },
  { value: "visited", label: "다녀왔어요", icon: Check },
  { value: null, label: "표시 안 함", icon: X },
] as const;

function PlaceMemoNote({ text, onEdit }: { text: string; onEdit: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    setExpanded(false);
  }, [text]);
  useEffect(() => {
    const node = textRef.current;
    if (!node) return;
    const measure = () => {
      if (!expanded) setOverflow(node.scrollHeight > node.clientHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, expanded]);
  return (
    <section
      className={`place-memo-inline ${expanded ? "is-expanded" : ""}`}
      aria-label="나만의 메모"
    >
      <LockKeyhole size={13} />
      <div>
        <p ref={textRef} id="place-memo-content">
          {text}
        </p>
        {(overflow || expanded) && (
          <button
            type="button"
            className="place-memo-expand"
            aria-expanded={expanded}
            aria-controls="place-memo-content"
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "접기" : "더 보기"}
          </button>
        )}
      </div>
      <button
        type="button"
        className="place-memo-edit"
        aria-label="메모 편집"
        aria-haspopup="dialog"
        title="메모 편집"
        onClick={onEdit}
      >
        <PenLine size={15} />
      </button>
    </section>
  );
}

export function PlaceDetailScreen({
  id,
  initialTab = "info",
}: {
  id: string;
  initialTab?: string;
}) {
  const { profile, records, patchRecord, notify } = usePlasurf();
  const [detail, setDetail] = useState<PlaceDetail>();
  const [error, setError] = useState("");
  const [tab, setTab] = useState(
    initialTab === "following" ? "following" : "info",
  );
  const [following, setFollowing] = useState<Schema["RepresentativeRecord"][]>(
    [],
  );
  const [savers, setSavers] = useState<Schema["ProfileSummary"][]>([]);
  const [options, setOptions] = useState<Schema["PlaceOptions"]>();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [editError, setEditError] = useState("");
  const [viewingReview, setViewingReview] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const reviewRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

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
        if (!active) return;
        setDetail(d);
        setFollowing(f.items);
        setSavers(s.items);
        setOptions(o);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id]);
  useEffect(() => {
    if (detail && initialTab === "my")
      reviewRef.current?.scrollIntoView({ block: "center" });
  }, [detail, initialTab]);

  function openEditor(next: Editor) {
    setMemo((records[id] ?? detail?.myRecord)?.memo ?? "");
    setEditError("");
    setEditor(next);
  }
  async function patch(body: RecordPatch, message: string) {
    if (busy) return false;
    setBusy(true);
    setEditError("");
    try {
      await patchRecord(id, body);
      notify(message);
      return true;
    } catch (e) {
      setEditError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function apply(body: RecordPatch, message: string) {
    if (await patch(body, message)) setEditor(null);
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
  const visit =
    visitOptions.find((v) => v.value === record.visitStatus) ?? visitOptions[2];
  const VisitIcon = record.visitStatus ? visit.icon : Flag;
  const scope =
    visibilityOptions.find((v) => v.value === record.visibility) ??
    visibilityOptions[0];
  const ScopeIcon = scope.icon;
  const dateLabel = (value: string) =>
    new Date(value).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });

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
          <div className="place-topline">
            <span className="place-category">
              {place.primaryType.name}
              <i />
              서울, 성수
            </span>
            <button
              type="button"
              className={`place-visit-trigger ${record.visitStatus ? "is-set" : ""}`}
              aria-haspopup="dialog"
              onClick={() => openEditor("visit")}
            >
              <VisitIcon size={15} />
              {record.visitStatus ? visit.label : "방문 표시"}
            </button>
          </div>
          <div className="place-title-row">
            <button
              type="button"
              className="place-icon-trigger"
              aria-label="지도 아이콘 변경"
              aria-haspopup="dialog"
              title="지도 아이콘 변경"
              onClick={() => openEditor("icon")}
            >
              <TypeIcon
                type={record.savedPlaceIconCode ?? place.primaryType.code}
                size={25}
              />
              <PenLine size={10} className="place-icon-edit" />
            </button>
            <h1>{place.name}</h1>
            <SaveButton id={id} className="place-save-icon" />
          </div>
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
          {record.memo ? (
            <PlaceMemoNote
              text={record.memo}
              onEdit={() => openEditor("memo")}
            />
          ) : (
            <button
              type="button"
              className="place-memo-add"
              aria-haspopup="dialog"
              onClick={() => openEditor("memo")}
            >
              <PenLine size={15} />
              메모 남기기
            </button>
          )}
          <div className="place-social-meta">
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
            <button
              type="button"
              className="place-scope-trigger"
              aria-label={`저장과 리뷰 공개 범위: ${scope.label}. 변경하기`}
              aria-haspopup="dialog"
              title={`${scope.label} · 공개 범위 변경`}
              onClick={() => openEditor("visibility")}
            >
              <ScopeIcon size={15} />
              <span>{scope.label}</span>
            </button>
          </div>
          {!review && (
            <Link className="place-write-link" href={reviewLink}>
              <PenLine size={16} />
              리뷰 쓰기
            </Link>
          )}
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

      {review && (
        <div className="place-personal-content">
          <button
            type="button"
            ref={reviewRef}
            id="my-review"
            className="place-review-summary"
            aria-label="내 리뷰 전체 보기"
            aria-haspopup="dialog"
            onClick={() => {
              setEditError("");
              setViewingReview(true);
            }}
          >
            <span className="place-review-summary-body">
              <span className="place-review-summary-heading">
                <strong>내 리뷰</strong>
                <span>{dateLabel(review.updatedAt)}</span>
                {review.rating !== null && (
                  <span className="place-review-summary-score">
                    <Star size={13} fill="currentColor" />
                    {review.rating.toFixed(1)}
                  </span>
                )}
              </span>
              {review.review ? (
                <span className="place-review-excerpt">{review.review}</span>
              ) : review.photos.length ? (
                <span className="place-review-excerpt muted">
                  사진 {review.photos.length}장
                </span>
              ) : null}
            </span>
            {review.photos[0] && (
              <span className="place-review-summary-photo">
                <img src={review.photos[0].url} alt="" />
                {review.photos.length > 1 && (
                  <span>+{review.photos.length - 1}</span>
                )}
              </span>
            )}
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      <div className="place-reading-main">
        <div
          className="place-tabs"
          role="tablist"
          aria-label="장소 정보와 지인의 리뷰"
        >
          {[
            ["info", "장소 정보"],
            ["following", `지인의 리뷰 ${following.length}`],
          ].map(([key, label], index) => (
            <button
              type="button"
              role="tab"
              key={key}
              id={`place-tab-${key}`}
              aria-selected={tab === key}
              aria-controls="place-tabpanel"
              tabIndex={tab === key ? 0 : -1}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              className={tab === key ? "active" : ""}
              onClick={() => setTab(key)}
              onKeyDown={(e) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                  return;
                e.preventDefault();
                const next =
                  e.key === "Home" ? 0 : e.key === "End" ? 1 : 1 - index;
                setTab(next === 0 ? "info" : "following");
                tabRefs.current[next]?.focus();
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="place-tabpanel"
          aria-labelledby={`place-tab-${tab}`}
        >
          {tab === "info" ? (
            <section className="place-information">
              <h2>위치</h2>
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
              <Link
                href={`/explore?display=map&q=${encodeURIComponent(place.name)}`}
                className="text-link"
              >
                지도에서 보기
                <ArrowUpRight size={14} />
              </Link>
            </section>
          ) : (
            <section className="place-review-list" aria-label="지인의 리뷰">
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
                        <small>{dateLabel(r.updatedAt)}</small>
                      </span>
                      {r.rating !== null && (
                        <span className="review-score">
                          <Star size={15} fill="currentColor" />
                          {r.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    {r.review && <p>{r.review}</p>}
                    {r.photos.length > 0 && (
                      <div className="reading-review-photos">
                        {r.photos.map((p) => (
                          <img
                            key={p.id}
                            src={p.url}
                            alt="지인 리뷰에 첨부된 장소 사진"
                          />
                        ))}
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <p className="place-review-empty">아직 지인의 리뷰가 없어요.</p>
              )}
            </section>
          )}
        </div>
      </div>

      {editor === "memo" && (
        <Modal
          title="나만의 메모"
          onClose={() => setEditor(null)}
          className="place-edit-modal"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void apply({ memo: memo.trim() || null }, "메모를 저장했어요.");
            }}
          >
            <label className="visually-hidden" htmlFor="place-memo">
              개인 메모
            </label>
            <textarea
              id="place-memo"
              className="place-memo-input"
              value={memo}
              maxLength={500}
              disabled={busy}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="다음에 올 때 기억할 것"
              autoFocus
            />
            <div className="place-memo-meta">
              <span>
                <LockKeyhole size={12} />
                나만 볼 수 있어요
              </span>
              <span>{memo.length} / 500</span>
            </div>
            {editError && (
              <p className="field-error" role="alert">
                {editError}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => setEditor(null)}
              >
                취소
              </button>
              <button
                type="submit"
                className="button"
                disabled={busy || memo === (record.memo ?? "")}
              >
                {busy ? "저장 중…" : "저장"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {editor === "icon" && (
        <Modal
          title="지도 아이콘"
          onClose={() => setEditor(null)}
          className="place-edit-modal"
        >
          {!record.saved && (
            <p className="place-icon-save-hint">
              다른 아이콘을 고르면 내 장소에도 저장돼요.
            </p>
          )}
          <div className="place-icon-choices">
            {[
              { code: null, label: "기본" },
              ...(options?.savedPlaceIcons ?? []),
            ].map((option) => (
              <button
                type="button"
                key={option.code ?? "default"}
                disabled={busy}
                aria-pressed={record.savedPlaceIconCode === option.code}
                onClick={() => {
                  if (!record.saved && option.code === null) {
                    setEditor(null);
                    return;
                  }
                  void apply(
                    {
                      ...(!record.saved ? { saved: true } : {}),
                      savedPlaceIconCode: option.code,
                    },
                    record.saved
                      ? "지도 아이콘을 바꿨어요."
                      : "선택한 아이콘으로 내 장소에 저장했어요.",
                  );
                }}
              >
                <TypeIcon
                  type={option.code ?? place.primaryType.code}
                  size={25}
                />
                <span>{option.label}</span>
                {record.savedPlaceIconCode === option.code && (
                  <Check size={13} className="place-choice-check" />
                )}
              </button>
            ))}
          </div>
          {editError && (
            <p className="field-error" role="alert">
              {editError}
            </p>
          )}
        </Modal>
      )}
      {editor === "visit" && (
        <Modal
          title="방문 표시"
          onClose={() => setEditor(null)}
          className="place-edit-modal"
        >
          <div className="place-choice-list">
            {visitOptions.map((option) => (
              <button
                type="button"
                key={option.value ?? "unset"}
                disabled={busy}
                aria-pressed={record.visitStatus === option.value}
                onClick={() =>
                  void apply(
                    { visitStatus: option.value },
                    "방문 표시를 바꿨어요.",
                  )
                }
              >
                <option.icon size={20} />
                <span>{option.label}</span>
                {record.visitStatus === option.value && <Check size={17} />}
              </button>
            ))}
          </div>
          {editError && (
            <p className="field-error" role="alert">
              {editError}
            </p>
          )}
        </Modal>
      )}
      {editor === "visibility" && (
        <Modal
          title="저장·리뷰 공개 범위"
          onClose={() => setEditor(null)}
          className="place-edit-modal"
        >
          <div className="place-choice-list">
            {visibilityOptions.map((option) => (
              <button
                type="button"
                key={option.value}
                disabled={busy}
                aria-pressed={scope.value === option.value}
                onClick={() =>
                  void apply(
                    { visibility: option.value },
                    "공개 범위를 바꿨어요.",
                  )
                }
              >
                <option.icon size={20} />
                <span>{option.label}</span>
                {scope.value === option.value && <Check size={17} />}
              </button>
            ))}
          </div>
          {editError && (
            <p className="field-error" role="alert">
              {editError}
            </p>
          )}
        </Modal>
      )}
      {viewingReview && review && (
        <ReviewViewer
          review={review}
          profile={profile}
          placeName={place.name}
          editHref={reviewLink}
          onClose={() => setViewingReview(false)}
          onDelete={() => {
            setEditError("");
            setDeleting(true);
          }}
        />
      )}
      {deleting && (
        <Modal title="리뷰를 삭제할까요?" onClose={() => setDeleting(false)}>
          <p className="muted">
            리뷰의 별점과 글, 사진이 삭제돼요. 저장·메모·방문 표시는 그대로
            남아요.
          </p>
          {editError && (
            <p className="field-error" role="alert">
              {editError}
            </p>
          )}
          <div className="modal-actions">
            <button
              className="button secondary"
              disabled={busy}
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
                ) {
                  setDeleting(false);
                  setViewingReview(false);
                }
              }}
            >
              {busy ? "삭제 중…" : "리뷰 삭제"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
