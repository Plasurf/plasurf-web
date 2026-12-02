import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ExploreScreen } from "@/features/explore/components/discover";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  // Saved places live in the profile now; explore no longer has a scope.
  if ((await searchParams).scope === "saved") redirect("/profile?filter=saved");
  return (
    <Suspense>
      <ExploreScreen />
    </Suspense>
  );
}
