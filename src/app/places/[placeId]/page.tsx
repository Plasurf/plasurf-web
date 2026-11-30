import { PlaceDetailScreen } from "@/components/place-detail";
export default async function PlacePage({
  params,
  searchParams,
}: {
  params: Promise<{ placeId: string }>;
  searchParams: Promise<{ tab?: string; write?: string }>;
}) {
  const { placeId } = await params;
  const query = await searchParams;
  return (
    <PlaceDetailScreen
      key={`${placeId}-${query.tab ?? "info"}-${query.write ?? "0"}`}
      id={placeId}
      initialTab={
        query.tab === "my" || query.tab === "following" ? query.tab : "info"
      }
      write={query.write === "1"}
    />
  );
}
