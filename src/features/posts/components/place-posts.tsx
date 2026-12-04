"use client";

import { routes } from "@/shared/routes";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PenLine } from "lucide-react";
import { FeedCards } from "@/features/feed/components/feed-cards";
import { ProfilePreview } from "@/features/profiles/components/profile-preview";
import type { ProfileRef } from "@/lib/data/types";
import { Loading, MoreButton } from "@/shared/ui/components";
import { usePlacePosts } from "../queries";
import styles from "./post.module.css";

export function PlacePosts({ placeId, viewerId }: { placeId: string; viewerId?: string }) {
  const router = useRouter();
  const query = usePlacePosts(placeId);
  const [author, setAuthor] = useState<ProfileRef>();
  const posts = query.data?.items ?? [];

  return (
    <section aria-label="이 장소의 게시글">
      <div className={styles.placePostActions}>
        <Link className="button secondary" href={routes.newPost(placeId)}>
          <PenLine size={16} aria-hidden="true" />
          게시글 쓰기
        </Link>
      </div>
      {query.isPending ? (
        <Loading text="이 장소의 게시글을 불러오는 중…" />
      ) : query.error ? (
        <div className={styles.placePostStatus} role="alert">
          <p>{query.error.message}</p>
          <button type="button" className="text-link" onClick={() => void query.refetch()}>다시 시도</button>
        </div>
      ) : posts.length ? (
        <FeedCards
          items={posts.map((post) => ({ kind: "post", post }))}
          onAuthor={(profile) => {
            if (profile.id === viewerId) router.push("/profile");
            else setAuthor(profile);
          }}
        />
      ) : (
        <p className={styles.placePostStatus}>아직 이 장소에 올라온 게시글이 없어요.</p>
      )}
      <MoreButton query={query} />
      {author && <ProfilePreview profile={author} onClose={() => setAuthor(undefined)} />}
    </section>
  );
}
