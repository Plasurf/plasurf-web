"use client";

import Link from "next/link";
import { Bookmark, Check, Flag, MapPin } from "lucide-react";
import type { Place } from "@/lib/data/types";

import { PlaceImage } from "@/shared/ui/place-image";

import { useMyPlaceRecord } from "../hooks";
import { useMyProfile } from "@/features/profiles/queries";
import { SaveButton } from "./save-button";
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
  const { record } = useMyPlaceRecord(place.id);
  const { data: profile } = useMyProfile();
  const image = (
    <PlaceImage
      src={place.photo?.url}
      alt={`${place.name} 공간 예시`}
      className="place-photo"
    />
  );
  const savedCount = place.savedMemberCount === null ? null
    : place.savedMemberCount - Number(!!place.savedByMe) + Number(!!record?.saved);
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
          {savedCount !== null && (
            <span>
              <Bookmark size={13} />
              {savedCount.toLocaleString("ko-KR")}명이 저장
            </span>
          )}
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
