"use client";

import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { isDataError } from "@/lib/data/errors";
import { useUIStore } from "@/shared/ui/provider";
import { useDeletePost } from "../queries";

export function DeletePostDialog({ postId, onClose }: { postId: string; onClose: () => void }) {
  const deletePost = useDeletePost();
  const notify = useUIStore((state) => state.notify);
  return (
    <ConfirmDialog
      title="게시글을 삭제할까요?"
      confirmLabel="삭제"
      busyLabel="삭제하는 중…"
      onClose={onClose}
      onConfirm={async () => {
        try {
          await deletePost.mutateAsync(postId);
          notify("게시글을 삭제했어요.");
        } catch (error) {
          // Deleted already (another tab): nothing left to do, the list drops it.
          if (!isDataError(error, "notFound")) throw error;
          notify("이미 삭제된 게시글이에요.");
        }
        onClose();
      }}
    >
      <p className="muted">글과 사진이 모두 삭제되고 되돌릴 수 없어요.</p>
    </ConfirmDialog>
  );
}
