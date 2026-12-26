"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMyProfile, useOtherProfile, useProfileCards } from "@/features/profiles/queries";
import { useFollowActions } from "@/features/relationships/use-follow-actions";
import { isDataError } from "@/lib/data/errors";
import type { ConnectionDirection } from "@/lib/data/types";
import { EmptyState, Loading } from "@/shared/ui/components";
import { OtherProfileHeader } from "./other-profile-header";
import { OtherProfilePlaces } from "./other-profile-places";
import { ProfileConnections } from "./profile-connections";
import layoutStyles from "./profile-layout.module.css";

export function OtherProfileScreen({ id }: { id: string }) {
  const { data: viewer } = useMyProfile();
  const router = useRouter();
  const targetId = viewer?.id === id ? "" : id;
  const personQuery = useOtherProfile(targetId);
  const cardsQuery = useProfileCards(targetId);
  const details = personQuery.data;
  const { blocked, ...followActions } = useFollowActions(id);
  const places = cardsQuery.data ?? [];
  // A private profile I don't follow (or a block) keeps its places to itself:
  // that is a state of the page, not a failure.
  const locked = isDataError(cardsQuery.error, "forbidden");
  const busy = personQuery.isPending || (cardsQuery.isPending && !locked);
  const failure = personQuery.error ?? (locked ? null : cardsQuery.error);
  const error = failure?.message ?? "";
  const missing = isDataError(failure, "notFound");
  const [connections, setConnections] = useState<ConnectionDirection>();
  useEffect(() => {
    if (viewer?.id === id) router.replace("/profile");
  }, [viewer?.id, id, router]);
  if (busy) return <Loading text="프로필을 불러오는 중…" />;
  if (error || !details)
    return (
      <EmptyState
        title={
          missing ? "프로필을 찾을 수 없어요" : "프로필을 불러오지 못했어요"
        }
        description={error}
        action={
          missing ? (
            <Link href="/" className="text-link">
              홈으로
            </Link>
          ) : (
            <button
              className="button secondary"
              onClick={() => {
                void personQuery.refetch();
                void cardsQuery.refetch();
              }}
            >
              다시 시도
            </button>
          )
        }
      />
    );
  const person = details.profile;

  return (
    <div className={`profile-page other-profile ${layoutStyles.root}`}>
      <OtherProfileHeader
        person={person}
        placeCount={places.length}
        showCounts={!blocked && !locked}
        blocked={blocked}
        followActions={followActions}
        onConnections={setConnections}
      />
      {blocked || locked ? (
        <EmptyState
          title={blocked ? "차단한 프로필이에요" : "비공개 프로필이에요"}
          description={blocked
            ? "서로의 기록과 팔로우 목록을 볼 수 없어요. ⋯ 메뉴에서 차단을 해제할 수 있어요."
            : followActions.requested
              ? "팔로우 요청을 보냈어요. 승인되면 저장한 장소를 볼 수 있어요."
              : "팔로우 요청이 승인되면 저장한 장소를 볼 수 있어요."}
        />
      ) : (
        <OtherProfilePlaces person={person} places={places} />
      )}
      {connections && (
        <ProfileConnections profileId={person.id} direction={connections} onClose={() => setConnections(undefined)} />
      )}
    </div>
  );
}
