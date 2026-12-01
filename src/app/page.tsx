import { Suspense } from "react";
import { Discover } from "@/features/explore/components/discover";
export default function HomePage() {
  return (
    <Suspense>
      <Discover />
    </Suspense>
  );
}
