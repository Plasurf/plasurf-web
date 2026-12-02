import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ExploreScreen } from "@/features/explore/components/discover";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string; display?: string; q?: string; at?: string }>;
}) {
  const params = await searchParams;
  // Saved places live in the profile. Explore's map shows search results
  // only; browsing an area happens on the home map.
  if (params.scope === "saved") redirect("/profile?filter=saved");
  if (params.display === "map" && !params.q?.trim()) redirect(`/?view=map${params.at ? `&at=${params.at}` : ""}`);
  return (
    <Suspense>
      <ExploreScreen />
    </Suspense>
  );
}
