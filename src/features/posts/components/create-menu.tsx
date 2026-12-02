"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { NotebookPen, Star } from "lucide-react";
import { PlacePicker } from "@/features/reviews/components/place-picker";
import { mockMode } from "@/lib/api/runtime";
import { Modal } from "@/shared/ui/components";
import styles from "./post.module.css";

export function CreateMenu({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<"post" | "review" | null>(mockMode ? null : "review");

  if (kind) {
    return (
      <PlacePicker
        forPost={kind === "post"}
        onClose={mockMode ? () => setKind(null) : onClose}
        onSelect={(place) => {
          onClose();
          const path = kind === "post" ? "posts/new" : "review";
          router.push(`/places/${encodeURIComponent(place.id)}/${path}`);
        }}
      />
    );
  }

  return (
    <Modal title="새로 만들기" onClose={onClose}>
      <div className={styles.createMenu}>
        <button type="button" onClick={() => setKind("post")} aria-label="게시글 쓰기">
          <NotebookPen size={21} aria-hidden="true" />
          <span><strong>게시글 쓰기</strong><small>장소에서의 순간을 사진이나 글로 남겨요.</small></span>
        </button>
        <button type="button" onClick={() => setKind("review")} aria-label="장소 리뷰 쓰기">
          <Star size={21} aria-hidden="true" />
          <span><strong>장소 리뷰 쓰기</strong><small>장소별로 내 리뷰 하나를 남기거나 수정해요.</small></span>
        </button>
      </div>
    </Modal>
  );
}
