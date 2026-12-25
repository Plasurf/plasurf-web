import { redirect } from "next/navigation";
import { first } from "@/shared/search-params";

// The old map URL: area browsing lives on the home map, search results on
// explore's result map.
export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; scope?: string | string[] }>;
}) {
  const params = await searchParams;
  if (first(params.scope) === "saved") redirect("/profile?filter=saved");
  const query = first(params.q)?.trim();
  redirect(query ? `/explore?${new URLSearchParams({ q: query, display: "map" })}` : "/?view=map");
}
