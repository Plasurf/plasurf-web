import { routes } from "@/shared/routes";
import { redirect } from "next/navigation";
import { PlaceDetailScreen } from "@/features/places/components/place-detail";
export default async function PlacePage({
  params,
  searchParams,
}: {
  params: Promise<{ placeId: string }>;
  searchParams: Promise<{ tab?: string; write?: string }>;
}) {
  const { placeId } = await params;
  const query = await searchParams;
  if (query.write === "1")
    redirect(routes.placeReview(placeId));
  return (
    <PlaceDetailScreen
      key={`${placeId}-${query.tab ?? "info"}-${query.write ?? "0"}`}
      id={placeId}
      initialTab={
        query.tab === "my" || query.tab === "following" || query.tab === "posts" ? query.tab : "info"
      }
    />
  );
}
