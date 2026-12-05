"use client";
import layoutStyles from "./profile-layout.module.css";
import { useMyProfile } from "@/features/profiles/queries";

import { useState } from "react";
import { ArrowLeftRight, Globe, LockKeyhole, Settings } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loading } from "@/shared/ui/components";
import { ProfilePlaces } from "@/features/profiles/components/profile-places";
import { ProfilePhoto } from "./profile-photo";
import { ProfileName } from "./profile-name";
import { ProfileBio } from "./profile-bio";
import { ProfileSettings } from "./profile-settings";
import { ProfileSwitcher } from "./profile-switcher";
import settingsStyles from "./profile-settings.module.css";
import { ProfileConnections } from "./profile-connections";
import type { ConnectionDirection } from "@/lib/data/types";
import { PlaceImage } from "@/shared/ui/place-image";
import { RestrictionNote } from "@/shared/ui/restriction";
import { useProfileCollection } from "../queries";
import { filterProfileEntries, profileFilters, readProfileFilter, type ProfileFilter } from "../collection";

export function ProfileScreen() {
  const { data: profile } = useMyProfile();
  const router = useRouter();
  const params = useSearchParams();
  const collection = useProfileCollection();
  const [query, setQuery] = useState("");
  // `?settings=account` opens settings at the account tab (after linking a sign-in).
  const settingsTab = params.get("settings") === "account" ? "account" as const : undefined;
  const [editing, setEditing] = useState(!!settingsTab);
  const [connections, setConnections] = useState<ConnectionDirection>();
  const [switching, setSwitching] = useState(false);
  const filter = readProfileFilter(params);
  function showCollection(nextFilter: ProfileFilter) {
    const next = new URLSearchParams(params.toString());
    next.delete("view");
    if (nextFilter === "all") next.delete("filter");
    else next.set("filter", nextFilter);
    router.replace(`/profile${next.size ? `?${next}` : ""}`, { scroll: false });
  }
  if (!profile) return <Loading />;
  const bio = profile.bio || "내가 좋아하는 장소를 모으는 중.";
  const recordedCount = filterProfileEntries(collection.entries, "recorded").length;
  function openEdit() {
    setEditing(true);
  }
  return (
    <div className={`profile-page ${layoutStyles.root}`}>
      <header className="profile-header">
        <ProfilePhoto
          className="profile-avatar"
          name={profile.nickname ?? profile.username}
          photo={profile.photo}
        />
        <div className="profile-details">
          <div className={layoutStyles.identity}>
            <div className={layoutStyles.identityTop}>
              <ProfileName nickname={profile.nickname} username={profile.username} />
              <span className={settingsStyles.tools}>
              <button
                type="button"
                className={`icon-button ${settingsStyles.trigger}`}
                aria-label="프로필 전환"
                aria-haspopup="dialog"
                title="프로필 전환"
                onClick={() => setSwitching(true)}
              >
                <ArrowLeftRight size={20} strokeWidth={1.8} />
              </button>
              <button
                type="button"
                className={`icon-button ${settingsStyles.trigger}`}
                aria-label="프로필 설정"
                aria-haspopup="dialog"
                title="설정"
                onClick={openEdit}
              >
                <Settings size={21} strokeWidth={1.8} />
              </button>
              </span>
            </div>
            <span className={layoutStyles.visibility}>
              {profile.visibility === "public" ? (
                <Globe size={12} />
              ) : (
                <LockKeyhole size={12} />
              )}{" "}
              {profile.visibility === "public" ? "공개 프로필" : "비공개 프로필"}
            </span>
          </div>
          <ProfileBio key={bio} text={bio} />
          {profile.restricted && <RestrictionNote target="profile" />}
          <div className="profile-statline">
            <button onClick={() => showCollection("recorded")}>
              내 기록 <b>{recordedCount}</b>
            </button>
            <button type="button" aria-label={`팔로워 ${profile.followerCount}명 목록 보기`} aria-haspopup="dialog" onClick={() => setConnections("followers")}>
              팔로워 <b>{profile.followerCount}</b>
            </button>
            <button type="button" aria-label={`팔로잉 ${profile.followingCount}명 목록 보기`} aria-haspopup="dialog" onClick={() => setConnections("following")}>
              팔로잉 <b>{profile.followingCount}</b>
            </button>
          </div>
        </div>
      </header>
      <div className="profile-filters" role="group" aria-label="내 장소 모아보기">
        {profileFilters.map((h) => {
          const first = filterProfileEntries(collection.entries, h.key, query)[0];
          return (
            <button
              type="button"
              key={h.key}
              id={`profile-filter-${h.key}`}
              className={filter === h.key ? "active" : ""}
              aria-pressed={filter === h.key}
              aria-controls="profile-collection"
              onClick={() => showCollection(h.key)}
            >
              <span>
                <PlaceImage
                  src={first?.record.representativeRecord?.photos[0]?.url}
                  fallbackSrc={first?.place.photo?.url}
                />
              </span>
              <strong>{h.name}</strong>
            </button>
          );
        })}
      </div>
      <div
        className="profile-collection"
        role="region"
        id="profile-collection"
        aria-labelledby={`profile-filter-${filter}`}
      >
        <ProfilePlaces
          {...collection}
          filter={filter}
          query={query}
          onQueryChange={setQuery}
        />
      </div>
      {switching && <ProfileSwitcher currentId={profile.id} onClose={() => setSwitching(false)} />}
      {editing && (
        <ProfileSettings
          profile={profile}
          initialTab={settingsTab}
          onClose={() => {
            setEditing(false);
            if (settingsTab) {
              const next = new URLSearchParams(params.toString());
              next.delete("settings");
              router.replace(`/profile${next.size ? `?${next}` : ""}`, { scroll: false });
            }
          }}
        />
      )}
      {connections && (
        <ProfileConnections profileId={profile.id} direction={connections} onClose={() => setConnections(undefined)} />
      )}
    </div>
  );
}
