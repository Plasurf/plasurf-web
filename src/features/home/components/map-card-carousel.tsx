"use client";

import { useEffect, useRef } from "react";
import type { Place } from "@/lib/api/types";
import styles from "./home.module.css";

// Cards rendered on each side of the selected one. Others are empty slots
// that keep their width, so snapping and swiping work while only nearby
// cards mount and fetch their extra data (savers, descriptions).
const WINDOW = 2;

// Mobile: one slot per pin in a horizontal snap row. Tapping a pin scrolls to
// its card; swiping to a card selects its pin.
export function MapCardCarousel({
  places,
  selected,
  onSelect,
  renderCard,
}: {
  places: Place[];
  selected: string;
  onSelect: (id: string) => void;
  renderCard: (place: Place) => React.ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const settling = useRef(false);

  useEffect(() => {
    const card = track.current?.querySelector<HTMLElement>(`[data-place-id="${CSS.escape(selected)}"]`);
    if (!card || !track.current) return;
    const left = card.offsetLeft - (track.current.clientWidth - card.clientWidth) / 2;
    if (Math.abs(track.current.scrollLeft - left) < 4) return;
    settling.current = true;
    track.current.scrollTo({ left, behavior: "smooth" });
    const done = window.setTimeout(() => (settling.current = false), 450);
    return () => window.clearTimeout(done);
  }, [selected]);

  useEffect(() => {
    const root = track.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (settling.current) return;
        const visible = entries.find((entry) => entry.isIntersecting && entry.intersectionRatio > 0.75);
        const id = (visible?.target as HTMLElement | undefined)?.dataset.placeId;
        if (id) onSelect(id);
      },
      { root, threshold: [0.75] },
    );
    root.querySelectorAll("[data-place-id]").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [places, onSelect]);

  const index = Math.max(0, places.findIndex(({ id }) => id === selected));
  return (
    <div className={styles.carousel} ref={track} aria-label="지도에 표시한 장소 미리보기">
      {places.map((place, i) => {
        const near = Math.abs(i - index) <= WINDOW;
        return (
          <div
            key={place.id}
            className={styles.carouselItem}
            data-place-id={place.id}
            aria-hidden={near ? undefined : true}
          >
            {near && renderCard(place)}
          </div>
        );
      })}
    </div>
  );
}
