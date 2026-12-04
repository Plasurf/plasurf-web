"use client";
import { Copy, MapPin } from "lucide-react";
import { useCopyText } from "@/shared/ui/use-copy-text";

/** A place's address that copies itself when pressed. */
export function AddressCopyButton({ address }: { address: string }) {
  const copy = useCopyText();
  return (
    <button
      className="place-address-copy"
      onClick={() => void copy(address, { done: "주소를 복사했어요.", failed: "주소를 복사하지 못했어요." })}
    >
      <MapPin size={15} />
      {address}
      <Copy size={13} />
    </button>
  );
}
