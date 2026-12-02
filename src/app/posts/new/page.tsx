"use client";

import { useRouter } from "next/navigation";
import { PlacePicker } from "@/features/reviews/components/place-picker";

export default function NewPostPage() {
  const router = useRouter();
  return (
    <PlacePicker
      forPost
      onClose={() => router.replace("/")}
      onSelect={(place) => router.replace(`/places/${encodeURIComponent(place.id)}/posts/new`)}
    />
  );
}
