"use client";

import { routes } from "@/shared/routes";
import { useRouter } from "next/navigation";
import { PlacePicker } from "@/features/reviews/components/place-picker";

export default function NewPostPage() {
  const router = useRouter();
  return (
    <PlacePicker
      forPost
      onClose={() => router.replace("/")}
      onSelect={(place) => router.replace(routes.newPost(place.id))}
    />
  );
}
