"use client";

import { Bookmark, ChevronRight, Users } from "lucide-react";
import { Modal, TypeIcon } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { BusinessStatusBadge } from "./business-status";
import type { MapPlace } from "./place-marker";
import styles from "./cluster-places-dialog.module.css";
import { placeAddressLine } from "../location";

export type ClusterPlaceRow = {
  place: MapPlace;
  badge?: string;
  saved: boolean;
};

/** The places behind a count circle; picking one selects it on the map. */
export function ClusterPlacesDialog({ rows, onPick, onClose }: {
  rows: ClusterPlaceRow[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal title={`이 근처 장소 ${rows.length}곳`} onClose={onClose} className={styles.dialog}>
      <ul className={styles.list}>
        {rows.map(({ place, badge, saved }) => {
          const friends = !!place.savedByFollowing;
          return (
            <li key={place.id}>
              <button type="button" className={styles.row} onClick={() => onPick(place.id)}>
                <span className={styles.thumb} aria-hidden="true">
                  {place.photo
                    ? <PlaceImage src={place.photo.url} className={styles.photo} loading="lazy" />
                    : <TypeIcon type={place.effectiveIconCode ?? place.primaryType.iconCode} size={20} />}
                </span>
                <span className={styles.body}>
                  <span className={styles.title}>
                    <span className={styles.name}>{place.name}</span>
                    {badge && <span className={styles.badge}>{badge}</span>}
                    {place.businessStatus && <BusinessStatusBadge status={place.businessStatus} />}
                  </span>
                  <span className={styles.meta}>
                    <TypeIcon type={place.primaryType.iconCode} size={12} />
                    <span>{place.primaryType.name}</span>
                    {placeAddressLine(place) && <><span aria-hidden="true">·</span><span className={styles.address}>{placeAddressLine(place)}</span></>}
                  </span>
                  {(saved || friends) && (
                    <span className={styles.marks}>
                      {saved && <span className={styles.mark}><Bookmark size={11} fill="currentColor" />내 저장</span>}
                      {friends && <span className={styles.mark}><Users size={11} strokeWidth={2.5} />지인 저장</span>}
                    </span>
                  )}
                </span>
                <ChevronRight className={styles.chevron} size={18} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
