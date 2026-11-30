import { redirect } from "next/navigation";

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; scope?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ display: "map" });
  if (params.q) query.set("q", params.q);
  if (params.type) query.set("type", params.type);
  if (params.scope === "saved" || params.scope === "following")
    query.set("scope", params.scope);
  redirect(`/explore?${query}`);
}
