import { Suspense } from "react";
import { ExploreScreen } from "@/features/explore/components/discover";
export default function ExplorePage() {
  return (
    <Suspense>
      <ExploreScreen />
    </Suspense>
  );
}
