"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookOpen,
  Check,
  Coffee,
  Compass,
  Flag,
  Heart,
  MapPin,
  Palette,
  Star,
  Trees,
  Utensils,
  X,
} from "lucide-react";
import type { Place } from "@/lib/api/types";
import { usePlasurf } from "@/shared/session/use-plasurf";
import { useState } from "react";

export function TypeIcon({ type, size = 20 }: { type: string; size?: number }) {
  const Icon =
    (
      {
        cafe: Coffee,
        coffee: Coffee,
        restaurant: Utensils,
        utensils: Utensils,
        bookstore: BookOpen,
        book: BookOpen,
        culture: Palette,
        palette: Palette,
        park: Trees,
        trees: Trees,
        heart: Heart,
        star: Star,
        flag: Flag,
      } as Record<string, typeof Coffee>
    )[type] ?? MapPin;
  return <Icon size={size} strokeWidth={1.8} />;
}
export function Avatar({
  name,
  index = 0,
  large = false,
  photo,
}: {
  name: string;
  index?: number;
  large?: boolean;
  photo?: { url: string } | null;
}) {
  return (
    <span
      className={`avatar avatar-${index % 4} ${large ? "avatar-large" : ""}`}
      aria-hidden="true"
    >
      {photo ? <img src={photo.url} alt="" /> : name.slice(0, 1)}
    </span>
  );
}
export function Modal({
  title,
  onClose,
  children,
  wide = false,
  side = false,
  className = "",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  side?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "modal-wide" : ""} ${side ? "modal-side" : ""} ${className}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-heading">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="닫기" onClick={onClose}>
          <X size={22} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function SaveButton({
  id,
  label = false,
  className = "",
}: {
  id: string;
  label?: boolean;
  className?: string;
}) {
  const { records, patchRecord, notify } = usePlasurf();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const saved = !!records[id]?.saved;
  async function save() {
    setBusy(true);
    try {
      await patchRecord(id, { saved: !saved });
      notify(
        saved
          ? "저장을 해제했어요. 남긴 기록은 그대로 보관돼요."
          : "내 장소에 저장했어요.",
      );
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }
  return (
    <>
      <button
        className={`${label ? "button" : "save-button"} ${saved ? "is-saved" : ""} ${className}`}
        disabled={busy}
        aria-label={saved ? "장소 저장 해제" : "장소 저장"}
        aria-pressed={saved}
        onClick={() => (saved ? setConfirm(true) : save())}
      >
        {label && saved ? (
          <Check size={19} />
        ) : (
          <Bookmark
            size={label ? 19 : 20}
            fill={saved ? "currentColor" : "none"}
          />
        )}{" "}
        {label && (busy ? "저장 중…" : saved ? "저장됨" : "내 장소에 저장")}
      </button>
      {confirm && (
        <Modal
          title="장소 저장을 해제할까요?"
          onClose={() => setConfirm(false)}
        >
          <p className="muted">
            저장 목록에서 장소가 사라져요. 메모와 방문 상태, 남긴 기록은 그대로
            보관됩니다.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setConfirm(false)}
            >
              취소
            </button>
            <button className="button" onClick={save} disabled={busy}>
              저장 해제
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function PlaceCard({
  place,
  compact = false,
  onOpen,
  openLabel,
}: {
  place: Pick<
    Place,
    "id" | "name" | "address" | "primaryType" | "photo" | "savedMemberCount"
  > &
    Partial<Pick<Place, "savedByMe" | "savedByFollowing">>;
  compact?: boolean;
  onOpen?: () => void;
  openLabel?: string;
}) {
  const { records, profile } = usePlasurf();
  const record = records[place.id];
  const image = (
    <img
      src={place.photo?.url ?? "/images/cafe-1.jpg"}
      alt={`${place.name} 공간 예시`}
      className="place-photo"
    />
  );
  const savedCount =
    place.savedMemberCount -
    Number(!!place.savedByMe) +
    Number(!!record?.saved);
  return (
    <article className={`place-card ${compact ? "place-card-compact" : ""}`}>
      <div className="place-photo-wrap">
        {onOpen ? (
          <button
            type="button"
            className="place-photo-link"
            aria-label={openLabel ?? `${place.name} 기록 보기`}
            onClick={onOpen}
          >
            {image}
          </button>
        ) : (
          <Link
            href={`/places/${place.id}`}
            className="place-photo-link"
            aria-label={`${place.name} 상세 보기`}
          >
            {image}
          </Link>
        )}
        <SaveButton id={place.id} />
        {record?.visitStatus && (
          <span
            className={`visit-badge ${record.visitStatus === "visited" ? "visited" : ""}`}
          >
            {record.visitStatus === "visited" ? (
              <Check size={12} />
            ) : (
              <Flag size={12} />
            )}
            {record.visitStatus === "visited" ? "다녀왔어요" : "가고 싶어요"}
          </span>
        )}
      </div>
      <div className="place-card-body">
        <span className="category-label">{place.primaryType.name}</span>
        <Link href={`/places/${place.id}`} className="place-name">
          {place.name}
        </Link>
        <p className="place-address">
          <MapPin size={13} />
          {place.address.replace("서울 ", "")}
        </p>
        <div className="place-card-meta">
          <span>
            <Bookmark size={13} />
            {savedCount.toLocaleString("ko-KR")}명이 저장
          </span>
          {place.savedByFollowing && !!profile?.followingCount && (
            <span className="friend-saved">
              <span className="mini-avatar">지</span>지인도 저장했어요
            </span>
          )}
        </div>
        {record?.memo && compact && <p className="card-memo">{record.memo}</p>}
      </div>
    </article>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-symbol">
        <Compass size={34} strokeWidth={1.4} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Loading({
  text = "장소를 불러오고 있어요",
}: {
  text?: string;
}) {
  return (
    <div className="loading" role="status">
      <span className="spinner" />
      {text}
    </div>
  );
}
