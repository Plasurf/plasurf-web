import type { Metadata } from "next";
import { ReviewEditor } from "@/features/reviews/components/review-editor";
export const metadata: Metadata = { title: "장소 게시물 작성" };
export default async function ReviewPage({
  params,
}: {
  params: Promise<{ placeId: string }>;
}) {
  const { placeId } = await params;
  return <ReviewEditor key={placeId} id={placeId} />;
}
