import { Suspense } from "react";
import { SavedPlaces } from "@/components/saved";
export default function SavedPage() {
  return (
    <Suspense>
      <SavedPlaces />
    </Suspense>
  );
}
