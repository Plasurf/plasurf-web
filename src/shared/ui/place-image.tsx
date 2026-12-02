"use client";

import { useState } from "react";

export const DEFAULT_PLACE_IMAGE = "/brand/place-default.svg";

export function PlaceImage({
  src,
  fallbackSrc,
  alt = "",
  className,
  loading,
}: {
  src?: string | null;
  fallbackSrc?: string | null;
  alt?: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const source =
    [src, fallbackSrc].find((url) => url && !failed.includes(url)) ??
    DEFAULT_PLACE_IMAGE;

  return (
    <img
      src={source}
      alt={alt}
      className={className}
      loading={loading}
      onError={
        source === DEFAULT_PLACE_IMAGE
          ? undefined
          : () => setFailed((previous) => [...previous, source])
      }
    />
  );
}
