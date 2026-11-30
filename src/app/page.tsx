import { Suspense } from "react";
import { Discover } from "@/components/discover";
export default function HomePage() {
  return (
    <Suspense>
      <Discover />
    </Suspense>
  );
}
