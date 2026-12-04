"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, PenLine } from "lucide-react";
import { LoginPrompt } from "@/features/auth/components/login-prompt";
import { SaveButton } from "@/features/places/components/save-button";
import { EmptyState, Loading, TypeIcon } from "@/shared/ui/components";
import { usePlace, usePlaceDescription } from "../queries";
import { BusinessStatusBadge } from "./business-status";
import layoutStyles from "./place-detail.module.css";
import { AddressCopyButton } from "./address-copy-button";
import { PlacePhotos } from "./place-photos";
import { regionName } from "../location";
import { PlaceLocation } from "./place-location";

/**
 * A place's page for guests: public place information only (policy: 로그인
 * 여부에 따른 열람). Saving and writing a review ask to log in; members'
 * records (saved counts, friends who saved, reviews, posts) are not shown.
 */
export function GuestPlaceDetail({ id }: { id: string }) {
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
        <PlacePhotos place={place} />
        <section className="place-overview">
          <div className="place-topline">
            <span className="place-category">
              <b>{place.primaryType.name}</b>
              {/* With no address, the area shows in the location line instead. */}
              {(place.address ?? place.lotAddress) && regionName(place.region) && (
                <>
                  <i />
                  {regionName(place.region)}
                </>
              )}
              <BusinessStatusBadge status={place.businessStatus} />
            </span>
          </div>
          <div className="place-title-row">
            <span className="place-icon-trigger" aria-hidden="true">
              <TypeIcon type={place.primaryType.iconCode} size={25} />
            </span>
            <h1>{place.name}</h1>
            <SaveButton id={id} className="place-save-icon" />
          </div>
          {description && <p className="place-overview-description">{description}</p>}
          <AddressCopyButton place={place} />
          <button type="button" className="place-write-link" aria-haspopup="dialog" onClick={() => setAsking(true)}>
            <PenLine size={16} />
            리뷰 쓰기
          </button>
          <p className={layoutStyles.guestNote}>로그인하면 이 장소를 저장한 지인과 지인의 리뷰를 볼 수 있어요.</p>
        </section>
      </div>
      <PlaceLocation place={place} />
      {asking && <LoginPrompt action="리뷰를 남길까요?" onClose={() => setAsking(false)} />}
    </div>
  );
}
