import type { Metadata } from "next";
import { PostEditScreen } from "@/features/posts/components/post-editor";

export const metadata: Metadata = { title: "게시글 수정" };

export default async function PostEditPage({ params }: { params: Promise<{ placeId: string; postId: string }> }) {
  const { placeId, postId } = await params;
  return <PostEditScreen key={postId} placeId={placeId} postId={postId} />;
}
