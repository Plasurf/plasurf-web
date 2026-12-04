"use client";
import { Copy, MapPin } from "lucide-react";
import type { PlaceInfo } from "@/lib/data/types";
import { useCopyText } from "@/shared/ui/use-copy-text";
import { placeLocationText } from "../location";

/**
 * A place's address that copies itself when pressed. Without an address the
 * confirmed area shows as plain text (no copy); with neither, nothing.
 */
export function AddressCopyButton({ place }: { place: Pick<PlaceInfo, "address" | "lotAddress" | "region"> }) {
  const copy = useCopyText();
  const location = placeLocationText(place);
  if (!location) return null;
  if (!location.copyable)
    return (
      <p className="place-address-copy">
        <MapPin size={15} />
        {location.text}
      </p>
    );
  return (
    <button
      className="place-address-copy"
      onClick={() => void copy(location.text, { done: "주소를 복사했어요.", failed: "주소를 복사하지 못했어요." })}
    >
      <MapPin size={15} />
      {location.text}
      <Copy size={13} />
    </button>
  );
}
