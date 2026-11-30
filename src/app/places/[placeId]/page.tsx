import { PlaceDetailScreen } from "@/components/place-detail";
export default async function PlacePage({
  params,
}: {
  params: Promise<{ placeId: string }>;
}) {
  const { placeId } = await params;
  return <PlaceDetailScreen id={placeId} />;
}
