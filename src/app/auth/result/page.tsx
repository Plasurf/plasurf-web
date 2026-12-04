import { redirect } from "next/navigation";

/** The earlier result address: kept for old links, now /auth/oauth/result. */
export default async function AuthResultPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (typeof value === "string") params.set(key, value);
  redirect(`/auth/oauth/result${params.size ? `?${params}` : ""}`);
}
