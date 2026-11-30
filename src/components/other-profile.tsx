"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, LayoutGrid, Map, Search } from "lucide-react";
import { api } from "@/lib/api/client";
import { ApiError, type Schema } from "@/lib/api/types";
import { usePlasurf } from "./provider";
import { Avatar, EmptyState, Loading, Modal, SaveButton } from "./ui";
import { MapCanvas } from "./map-canvas";
import { ReviewViewer } from "./review-viewer";

export function OtherProfileScreen({ id }: { id: string }) {
  const { profile: viewer, refresh, notify } = usePlasurf();
  const router = useRouter();
  const [details, setDetails] = useState<Schema["OtherProfile"]>();
  const [places, setPlaces] = useState<Schema["ProfileSavedPlace"][]>([]);
  const [busy, setBusy] = useState(true);
  const [followingBusy, setFollowingBusy] = useState(false);
  const [error, setError] = useState("");
  const [followError, setFollowError] = useState("");
  const [missing, setMissing] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [map, setMap] = useState(false);
  const [selected, setSelected] = useState<Schema["ProfileSavedPlace"]>();

  useEffect(() => {
    if (viewer?.id === id) {
      router.replace("/profile");
      return;
    }
    let active = true;
    setBusy(true);
    setError("");
    Promise.all([api.otherProfile(id), api.profilePlaces(id)])
      .then(([person, collection]) => {
        if (active) {
          setDetails(person);
          setPlaces(collection.items);
        }
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setMissing(e instanceof ApiError && e.status === 404);
        }
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [id, viewer?.id, router, retry]);

  async function toggleFollow() {
    if (!details?.viewer || followingBusy) return;
    setFollowingBusy(true);
    setFollowError("");
    try {
      const following = details.viewer.following;
      if (following) await api.unfollow(id);
      else await api.follow(id);
      setDetails(await api.otherProfile(id));
      await refresh();
      notify(following ? "팔로우를 해제했어요." : "팔로우했어요.");
    } catch (e) {
      setFollowError((e as Error).message);
    } finally {
      setFollowingBusy(false);
    }
  }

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
              onClick={() => setRetry((value) => value + 1)}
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
    <div className="ig-profile other-profile">
      <header className="ig-profile-header">
        <div className="ig-profile-avatar">
          <Avatar
            name={person.nickname ?? person.username}
            photo={person.photo}
            large
          />
        </div>
        <div className="ig-profile-details">
          <div className="ig-profile-top">
            <h1>{person.username}</h1>
            {details.viewer && (
              <button
                className={`button ${details.viewer.following ? "secondary" : ""}`}
                disabled={followingBusy}
                onClick={toggleFollow}
                aria-label={`${person.username} ${details.viewer.following ? "팔로우 해제" : "팔로우"}`}
              >
                {followingBusy
                  ? "처리 중…"
                  : details.viewer.following
                    ? "팔로잉"
                    : "팔로우"}
              </button>
            )}
          </div>
          <div className="ig-profile-statline">
            <span>
              저장한 장소 <b>{places.length}</b>
            </span>
            <span>
              팔로워 <b>{person.followerCount.toLocaleString("ko-KR")}</b>
            </span>
            <span>
              팔로잉 <b>{person.followingCount.toLocaleString("ko-KR")}</b>
            </span>
          </div>
          <div className="ig-profile-description">
            <strong>{person.nickname ?? person.username}</strong>
            {person.bio && <p>{person.bio}</p>}
          </div>
          {followError && (
            <p className="follow-suggestion-feedback" role="alert">
              {followError}
            </p>
          )}
        </div>
      </header>
      <div className="ig-profile-grid-tabs">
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
            maxLength={200}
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
        <div className="other-profile-grid">
          {shown.map((place) => (
            <article className="other-profile-place" key={place.id}>
              <button
                className="other-profile-place-photo"
                onClick={() => setSelected(place)}
                aria-label={`${place.name}, ${person.nickname ?? person.username}의 기록 보기`}
              >
                <img
                  src={place.photo?.url ?? "/images/cafe-1.jpg"}
                  alt={place.name}
                />
              </button>
              <SaveButton id={place.id} />
              <div className="other-profile-place-caption">
                <Link href={`/places/${place.id}`}>{place.name}</Link>
                <span>{place.primaryType.name}</span>
              </div>
            </article>
          ))}
        </div>
      )}
      {selected && (
        <PublicPlaceRecord
          key={selected.id}
          profile={person}
          place={selected}
          onClose={() => setSelected(undefined)}
        />
      )}
    </div>
  );
}

function PublicPlaceRecord({
  profile,
  place,
  onClose,
}: {
  profile: Schema["ProfileInfo"];
  place: Schema["ProfileSavedPlace"];
  onClose: () => void;
}) {
  const [record, setRecord] = useState<Schema["RepresentativeRecord"]>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    api
      .profileRecord(profile.id, place.id)
      .then((result) => {
        if (active) setRecord(result);
      })
      .catch((e) => {
        if (active && !(e instanceof ApiError && e.status === 404))
          setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [profile.id, place.id, retry]);
  if (!busy && record)
    return (
      <ReviewViewer
        review={record}
        profile={profile}
        placeName={place.name}
        placeHref={`/places/${place.id}`}
        onClose={onClose}
      />
    );
  return (
    <Modal title={place.name} onClose={onClose}>
      {busy ? (
        <Loading text="장소 기록을 불러오는 중…" />
      ) : error ? (
        <div className="follow-suggestion-feedback" role="alert">
          <p>{error}</p>
          <button onClick={() => setRetry((value) => value + 1)}>
            다시 시도
          </button>
        </div>
      ) : (
        <div className="public-place-empty">
          <img src={place.photo?.url} alt={place.name} />
          <p>공개된 기록이 없어요.</p>
        </div>
      )}
      <div className="modal-actions">
        <Link
          href={`/places/${place.id}`}
          className="button secondary"
          onClick={onClose}
        >
          장소 정보 보기
        </Link>
      </div>
    </Modal>
  );
}
