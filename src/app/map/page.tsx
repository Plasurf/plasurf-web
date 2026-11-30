import { Suspense } from "react";
import { PlacesMap } from "@/components/places-map";
export default function MapPage() {
  return (
    <Suspense>
      <PlacesMap />
    </Suspense>
  );
}
