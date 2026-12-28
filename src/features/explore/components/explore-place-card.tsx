"use client";
import { routes } from "@/shared/routes";
import { BusinessStatusBadge } from "@/features/places/components/business-status";
import { SaveButton } from "@/features/places/components/save-button";
import { useMyPlaceRecord } from "@/features/places/my-records";

import Link from "next/link";
import { MapPin, UsersRound } from "lucide-react";
import type { Place } from "@/lib/data/types";
import { TypeIcon } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { PlaceSavingFriends } from "./place-saving-friends";
import styles from "./explore-place-card.module.css";
import { placeAddressLine } from "@/features/places/location";

export function ExplorePlaceCard({ place }: { place: Place }) {
  // The card's own savedByMe, until I change the record here.
  const { saved } = useMyPlaceRecord(place.id, { savedByMe: place.savedByMe });
  // Member records: guests see no saved count.
  const savedCount = place.savedMemberCount === null ? null : Math.max(
    0,
    place.savedMemberCount - Number(!!place.savedByMe) + Number(saved),
  );

  return (
    <article className={styles.card} aria-label={place.name}>
      <PlaceImage
        className={styles.photo}
        src={place.photo?.url}
        loading="lazy"
      />
      <Link href={routes.place(place.id)} className={styles.details}>
        <div className={styles.heading}>
          <h2 className={styles.name}>{place.name} <BusinessStatusBadge status={place.businessStatus} onPhoto /></h2>
          <span className={styles.type}>
            <TypeIcon type={place.primaryType.iconCode} size={14} />
            {place.primaryType.name}
          </span>
        </div>
        <div className={styles.footer}>
          {placeAddressLine(place) && (
            <p className={styles.address}>
              <MapPin size={14} aria-hidden="true" />
              <span>{placeAddressLine(place)}</span>
            </p>
          )}
          {savedCount !== null && (
            <span className={styles.savedCount}>
              <UsersRound size={14} aria-hidden="true" />
              <span>
                {savedCount.toLocaleString("ko-KR")}
                <span className={styles.savedLabel}>명이 저장</span>
                <span className={styles.mobileSavedLabel}>명</span>
              </span>
            </span>
          )}
        </div>
      </Link>
      <SaveButton id={place.id} savedByMe={place.savedByMe} className={styles.save} />
      <PlaceSavingFriends placeId={place.id} placeName={place.name} />
    </article>
  );
}
