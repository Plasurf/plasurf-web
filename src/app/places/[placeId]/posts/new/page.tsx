import type { Metadata } from "next";
import { PostEditor } from "@/features/posts/components/post-editor";

export const metadata: Metadata = { title: "장소 게시글 작성" };

export default async function PlacePostPage({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  return <PostEditor key={placeId} placeId={placeId} />;
}
