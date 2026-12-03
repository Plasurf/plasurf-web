"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, MapPin, PenLine } from "lucide-react";
import { LoginPrompt } from "@/features/auth/components/login-prompt";
import { MapCanvas } from "@/features/places/components/map-canvas";
import { SaveButton } from "@/features/places/components/save-button";
import { EmptyState, Loading, TypeIcon } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { useUIStore } from "@/shared/ui/provider";
import { usePlace, usePlaceDescription } from "../queries";
import { BUSINESS_STATUS_LABEL, BusinessStatusBadge } from "./business-status";
import layoutStyles from "./place-detail.module.css";

/**
 * A place's page for guests: public place information only (policy: 로그인
 * 여부에 따른 열람). Saving and writing a review ask to log in; members'
 * records (saved counts, friends who saved, reviews, posts) are not shown.
 */
export function GuestPlaceDetail({ id }: { id: string }) {
  const notify = useUIStore((state) => state.notify);
  const detailQuery = usePlace(id);
  const description = usePlaceDescription(id).data;
  const [asking, setAsking] = useState(false);

  if (detailQuery.error)
    return (
      <EmptyState
        title="장소를 찾을 수 없어요"
        description={detailQuery.error.message}
        action={<Link href="/explore" className="button">다른 장소 둘러보기</Link>}
      />
    );
  if (!detailQuery.data) return <Loading />;
  const { place } = detailQuery.data;

  return (
    <div className={`place-detail-page ${layoutStyles.root}`}>
      <Link className="place-back" href="/explore">
        <ArrowLeft size={16} />
        장소 둘러보기
      </Link>
      <div className="place-introduction">
        <div className="place-cover">
          <PlaceImage src={place.photo?.url} alt={`${place.name} 공간 예시`} />
        </div>
        <section className="place-overview">
          <div className="place-topline">
            <span className="place-category">
              <b>{place.primaryType.name}</b>
              <i />
              서울, 성수
              <BusinessStatusBadge status={place.businessStatus} />
            </span>
          </div>
          <div className="place-title-row">
            <span className="place-icon-trigger" aria-hidden="true">
              <TypeIcon type={place.primaryType.code} size={25} />
            </span>
            <h1>{place.name}</h1>
            <SaveButton id={id} className="place-save-icon" />
          </div>
          {description && <p className="place-overview-description">{description}</p>}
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
          <button type="button" className="place-write-link" aria-haspopup="dialog" onClick={() => setAsking(true)}>
            <PenLine size={16} />
            리뷰 쓰기
          </button>
          <p className={layoutStyles.guestNote}>로그인하면 이 장소를 저장한 지인과 지인의 리뷰를 볼 수 있어요.</p>
        </section>
      </div>
      <section className="place-information">
        <h2>위치</h2>
        <div className="place-location">
          <MapPin size={20} />
          <div>
            <strong>{place.address}</strong>
            {place.locationDetail && <p>{place.locationDetail}</p>}
            <small>
              {place.primaryType.name} · {BUSINESS_STATUS_LABEL[place.businessStatus]}
            </small>
          </div>
        </div>
        <div className="place-map-preview">
          <MapCanvas places={[{ ...place, savedByMe: false, savedByFollowing: false, savedMemberCount: null }]} selected={id} simple />
        </div>
      </section>
      {asking && <LoginPrompt action="리뷰를 남길까요?" onClose={() => setAsking(false)} />}
    </div>
  );
}
