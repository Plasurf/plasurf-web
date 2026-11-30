import { redirect } from "next/navigation";

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; filter?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({
    view: params.view === "recorded" ? "recorded" : "saved",
  });
  if (
    params.filter &&
    ["wantToGo", "visited", "unset", "private"].includes(params.filter)
  )
    query.set("filter", params.filter);
  redirect(`/profile?${query}`);
}
