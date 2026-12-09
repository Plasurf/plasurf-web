"use client";
import { routes } from "@/shared/routes";
import { MAX_PLACE_QUERY } from "@/lib/data/places";
import { isDataError } from "@/lib/data/errors";
import type { ProfileView, SavedPlace } from "@/lib/data/types";
import layoutStyles from "./profile-layout.module.css";
import { useMyProfile } from "@/features/profiles/queries";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, LayoutGrid, Map, Search } from "lucide-react";
import { useOtherProfile, useProfileCards, useProfileRecord } from "@/features/profiles/queries";
import { ProfileSafetyMenu } from "@/features/relationships/components/profile-safety-menu";
import { useFollowActions } from "@/features/relationships/use-follow-actions";
import type { ConnectionDirection } from "@/lib/data/types";
import { EmptyState, Loading, Modal } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { ProfilePlaceCard } from "./profile-place-card";
import { MapCanvas } from "@/features/places/components/map-canvas";
import { ReviewViewer } from "@/features/reviews/components/review-viewer";
import { ReportDialog } from "@/features/relationships/components/report-dialog";
import { ProfilePhoto } from "./profile-photo";
import { ProfileName } from "./profile-name";
import { ProfileBio } from "./profile-bio";
import { ProfileConnections } from "./profile-connections";
import { ProfileFollowButton } from "./profile-follow-button";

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
  const [query, setQuery] = useState("");
  const [map, setMap] = useState(false);
  const [selected, setSelected] = useState<SavedPlace>();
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
  const shown = places.filter((place) => place.name.includes(query.trim()));

  return (
    <div className={`profile-page other-profile ${layoutStyles.root}`}>
      <header className="profile-header">
        <ProfilePhoto
          className="profile-avatar"
          name={person.nickname ?? person.username}
          photo={person.photo}
        />
        <div className="profile-details">
          <div className={layoutStyles.identity}>
            <ProfileName nickname={person.nickname} username={person.username} />
          </div>
          {person.bio && <ProfileBio key={person.bio} text={person.bio} />}
          {/* Counts show only where the lists may be seen (policy: 저장 수와 관계 수). */}
          {!blocked && !locked && person.followerCount !== null && person.followingCount !== null && <div className="profile-statline">
            <span>
              저장한 장소 <b>{places.length}</b>
            </span>
            <button type="button" aria-label={`팔로워 ${person.followerCount}명 목록 보기`} aria-haspopup="dialog" onClick={() => setConnections("followers")}>
              팔로워 <b>{person.followerCount.toLocaleString("ko-KR")}</b>
            </button>
            <button type="button" aria-label={`팔로잉 ${person.followingCount}명 목록 보기`} aria-haspopup="dialog" onClick={() => setConnections("following")}>
              팔로잉 <b>{person.followingCount.toLocaleString("ko-KR")}</b>
            </button>
          </div>}
          <div className={layoutStyles.followActions}>
            {!blocked && (
              <ProfileFollowButton username={person.username} {...followActions} loading={followActions.loading} />
            )}
            <ProfileSafetyMenu profile={person} blocked={blocked} />
            {followActions.error && (
              <p className="follow-suggestion-feedback" role="alert">{followActions.error}</p>
            )}
          </div>
        </div>
      </header>
      {blocked || locked ? (
        <EmptyState
          title={blocked ? "차단한 프로필이에요" : "비공개 프로필이에요"}
          description={blocked
            ? "서로의 기록과 팔로우 목록을 볼 수 없어요. ⋯ 메뉴에서 차단을 해제할 수 있어요."
            : followActions.requested
              ? "팔로우 요청을 보냈어요. 승인되면 저장한 장소를 볼 수 있어요."
              : "팔로우 요청이 승인되면 저장한 장소를 볼 수 있어요."}
        />
      ) : <>
      <div className="profile-view-tabs">
        <h2 className="other-profile-collection-heading">
          <Bookmark size={15} />
          저장한 장소
        </h2>
      </div>
      <div className="profile-collection-tools">
        <span className="profile-result-count" aria-live="polite">
          {shown.length}곳
        </span>
        <label className="profile-place-search">
          <Search size={16} />
          <input
            aria-label={`${person.username}의 장소 이름 검색`}
            placeholder="장소 찾기"
            value={query}
            maxLength={MAX_PLACE_QUERY}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="profile-view-switch">
          <button
            aria-label="사진으로 보기"
            aria-pressed={!map}
            onClick={() => setMap(false)}
          >
            <LayoutGrid size={19} />
          </button>
          <button
            aria-label="지도로 보기"
            aria-pressed={map}
            onClick={() => setMap(true)}
          >
            <Map size={19} />
          </button>
        </div>
      </div>
      {!shown.length ? (
        <EmptyState
          title={
            query.trim()
              ? "조건에 맞는 장소가 없어요"
              : "공개된 저장 장소가 없어요"
          }
          description={
            query.trim()
              ? "다른 장소 이름으로 찾아보세요."
              : "이 프로필이 공개한 장소가 여기에 모여요."
          }
        />
      ) : map ? (
        <div className="profile-places-map">
          <MapCanvas places={shown} onSelect={setSelected} />
        </div>
      ) : (
        <div className="place-grid place-gallery">
          {shown.map((place) => (
            <PublicProfilePlaceCard
              key={place.id}
              place={place}
              profileId={person.id}
              onOpen={() => setSelected(place)}
              openLabel={`${place.name}, ${person.nickname ?? person.username}의 기록 보기`}
            />
          ))}
        </div>
      )}
      </>}
      {selected && (
        <PublicPlaceRecord
          key={selected.id}
          profile={person}
          place={selected}
          onClose={() => setSelected(undefined)}
        />
      )}
      {connections && (
        <ProfileConnections profileId={person.id} direction={connections} onClose={() => setConnections(undefined)} />
      )}
    </div>
  );
}

function PublicProfilePlaceCard({
  place,
  profileId,
  onOpen,
  openLabel,
}: {
  place: SavedPlace;
  profileId: string;
  onOpen: () => void;
  openLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } }, { rootMargin: "160px" });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const query = useProfileRecord(profileId, visible ? place.id : "");
  const failed =
    query.isError &&
    !isDataError(query.error, "notFound");
  return (
    <div ref={ref} className="profile-card-slot"><ProfilePlaceCard
      place={place}
      iconCode={place.effectiveIconCode}
      review={query.data}
      loading={query.isPending}
      onRetry={failed ? () => void query.refetch() : undefined}
      onOpen={onOpen}
      openLabel={openLabel}
    /></div>
  );
}

function PublicPlaceRecord({
  profile,
  place,
  onClose,
}: {
  profile: ProfileView;
  place: SavedPlace;
  onClose: () => void;
}) {
  const recordQuery = useProfileRecord(profile.id, place.id);
  const [reporting, setReporting] = useState(false);
  const record = recordQuery.data;
  const busy = recordQuery.isPending;
  const error =
    isDataError(recordQuery.error, "notFound")
      ? ""
      : (recordQuery.error?.message ?? "");
  if (!busy && record)
    return reporting ? (
      <ReportDialog
        target={{ kind: "review", reviewId: record.id }}
        version={record.version}
        subject={`@${profile.username}님의 ${place.name} 리뷰`}
        onClose={() => setReporting(false)}
      />
    ) : (
      <ReviewViewer
        review={record}
        profile={profile}
        placeName={place.name}
        placeHref={routes.place(place.id)}
        onClose={onClose}
        onReport={() => setReporting(true)}
      />
    );
  return (
    <Modal title={place.name} onClose={onClose}>
      {busy ? (
        <Loading text="장소 기록을 불러오는 중…" />
      ) : error ? (
        <div className="follow-suggestion-feedback" role="alert">
          <p>{error}</p>
          <button onClick={() => void recordQuery.refetch()}>다시 시도</button>
        </div>
      ) : (
        <div className="public-place-empty">
          <PlaceImage src={place.photo?.url} alt={place.name} />
          <p>공개된 기록이 없어요.</p>
        </div>
      )}
      <div className="modal-actions">
        <Link
          href={routes.place(place.id)}
          className="button secondary"
          onClick={onClose}
        >
          장소 정보 보기
        </Link>
      </div>
    </Modal>
  );
}
