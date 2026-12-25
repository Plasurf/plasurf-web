import { Suspense } from "react";
import { redirect } from "next/navigation";
import { first } from "@/shared/search-params";
import { ExploreScreen } from "@/features/explore/components/discover";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<"scope" | "display" | "q" | "at", string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const at = first(params.at);
  // Saved places live in the profile. Explore's map shows search results
  // only; browsing an area happens on the home map.
  if (first(params.scope) === "saved") redirect("/profile?filter=saved");
  if (first(params.display) === "map" && !first(params.q)?.trim())
    redirect(`/?${new URLSearchParams({ view: "map", ...(at ? { at } : {}) })}`);
  return (
    <Suspense>
      <ExploreScreen />
    </Suspense>
  );
}
