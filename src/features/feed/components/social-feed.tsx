"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useHomeTimeline } from "@/features/feed/queries";
import { ProfilePreview } from "@/features/profiles/components/profile-preview";
import { useMyProfile } from "@/features/profiles/queries";
import type { Schema } from "@/lib/api/types";
import { EmptyState, Loading } from "@/shared/ui/components";
import { HomeSidebar } from "./home-sidebar";
import { FeedCards } from "./feed-cards";
import layoutStyles from "./feed-layout.module.css";

export function SocialFeed() {
  const { items, busy, error } = useHomeTimeline();
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const hasEntries = items.length > 0;
  const [friend, setFriend] = useState<Schema["ProfileSummary"]>();
  function openAuthor(author: Schema["ProfileSummary"]) {
    if (author.id === profile?.id) router.push("/profile");
    else setFriend(author);
  }

  return (
    <div className={`ig-home ${layoutStyles.root}`}>
      <section
        className="ig-timeline"
        aria-label="게시글과 장소 리뷰"
      >
        {!busy && hasEntries ? (
          <>
            {error && <p className="ig-posts field-error" role="alert">피드 일부를 불러오지 못했어요. {error}</p>}
            <FeedCards items={items} onAuthor={openAuthor} />
          </>
        ) : (
          <div className="ig-posts">
            {busy ? (
              <Loading />
            ) : error ? (
              <EmptyState title="피드를 불러오지 못했어요" description={error} />
            ) : (
              <EmptyState
                title="아직 새로운 기록이 없어요"
                description="팔로우한 사람들의 게시글과 장소 리뷰가 여기에 모여요."
                action={
                  <Link href="/explore" className="button">
                    장소 탐색
                  </Link>
                }
              />
            )}
          </div>
        )}
        {!busy && !error && hasEntries && (
          <div className="ig-feed-end">
            <CheckCircle2 size={42} strokeWidth={1.2} />
            <h2>오늘의 취향을 모두 둘러봤어요</h2>
            <p>다른 장소가 궁금하다면 탐색에서 만나 보세요.</p>
            <Link href="/explore" className="text-link">
              더 많은 장소 둘러보기
            </Link>
          </div>
        )}
      </section>
      <HomeSidebar onProfile={setFriend} />
      {friend && (
        <ProfilePreview
          key={friend.id}
          profile={friend}
          onClose={() => setFriend(undefined)}
        />
      )}
    </div>
  );
}
