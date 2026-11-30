import { Suspense } from "react";
import { ExploreScreen } from "@/components/discover";
export default function ExplorePage() {
  return (
    <Suspense>
      <ExploreScreen />
    </Suspense>
  );
}
