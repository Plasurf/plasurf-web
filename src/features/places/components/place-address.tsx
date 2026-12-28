"use client";
import { useId, useState } from "react";
import { ChevronDown, Copy, MapPin } from "lucide-react";
import type { PlaceInfo } from "@/lib/data/types";
import { useCopyText } from "@/shared/ui/use-copy-text";
import { placeAddresses } from "../location";

/**
 * A place's full address on its page (policy: 회원 화면의 주소 표기). The road
 * address, else the lot-number one, copies itself when pressed; with both,
 * 지번주소 보기 unfolds the lot-number one, which copies itself too. Without
 * an address the area shows as plain text, and without that 주소 정보 없음.
 */
export function PlaceAddress({ place }: { place: Pick<PlaceInfo, "address" | "lotAddress" | "region"> }) {
  const copy = useCopyText();
  const [lotOpen, setLotOpen] = useState(false);
  const lotId = useId();
  const addresses = placeAddresses(place);
  if (addresses.kind !== "address")
    return (
      <div className="place-addresses">
        <p className="place-address-copy">
          <MapPin size={15} />
          {addresses.kind === "region" ? addresses.text : "주소 정보 없음"}
        </p>
      </div>
    );
  const copyButton = (text: string, label?: string) => (
    <button
      type="button"
      className="place-address-copy"
      onClick={() => void copy(text, { done: "주소를 복사했어요.", failed: "주소를 복사하지 못했어요." })}
    >
      {label ? <b>{label}</b> : <MapPin size={15} />}
      {text}
      <Copy size={13} />
    </button>
  );
  return (
    <div className="place-addresses">
      {copyButton(addresses.main)}
      {addresses.lot && (
        <>
          <button
            type="button"
            className={`place-lot-toggle ${lotOpen ? "is-open" : ""}`}
            aria-expanded={lotOpen}
            aria-controls={lotId}
            onClick={() => setLotOpen((open) => !open)}
          >
            지번주소 보기
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          <div id={lotId} hidden={!lotOpen}>
            {copyButton(addresses.lot, "지번")}
          </div>
        </>
      )}
    </div>
  );
}
