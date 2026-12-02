import { redirect } from "next/navigation";

// The old map URL: area browsing lives on the home map, search results on
// explore's result map.
export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; scope?: string }>;
}) {
  const params = await searchParams;
  if (params.scope === "saved") redirect("/profile?filter=saved");
  const query = params.q?.trim();
  redirect(query ? `/explore?${new URLSearchParams({ q: query, display: "map" })}` : "/?view=map");
}
