"use client";

import { useRef, useState } from "react";
import {
  Bookmark,
  ChevronDown,
  Globe,
  LockKeyhole,
  LogOut,
  Pencil,
  Settings2,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api/client";
import { usePlasurf } from "@/components/provider";
import { Avatar, Loading, Modal } from "@/components/ui";
import { ProfilePlaces } from "./profile-places";

export function ProfileScreen() {
  const { profile, records, refresh, notify } = usePlasurf();
  const router = useRouter();
  const params = useSearchParams();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [busy, setBusy] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const view = params.get("view") === "recorded" ? "recorded" : "saved";
  const requestedFilter = params.get("filter") ?? "all";
  const filter = ["all", "wantToGo", "visited", "unset", "private"].includes(
    requestedFilter,
  )
    ? requestedFilter
    : "all";
  function showCollection(nextView: "saved" | "recorded", nextFilter = "all") {
    const query = new URLSearchParams(params.toString());
    query.set("view", nextView);
    if (nextFilter === "all") query.delete("filter");
    else query.set("filter", nextFilter);
    router.replace(`/profile?${query}`, { scroll: false });
  }
  function selectTab(index: number) {
    showCollection(index === 0 ? "saved" : "recorded");
    tabRefs.current[index]?.focus();
  }
  if (!profile) return <Loading />;
  const savedCount = Object.values(records).filter((r) => r.saved).length;
  const recordedCount = Object.values(records).filter(
    (r) => r.memo || r.visitStatus || r.representativeRecord,
  ).length;
  function openEdit() {
    setNickname(profile!.nickname ?? "");
    setBio(profile!.bio ?? "");
    setVisibility(profile!.visibility);
    setEditing(true);
  }
  const highlights = [
    { key: "all", name: "전체", image: "cafe-2.jpg" },
    { key: "wantToGo", name: "가고 싶은 곳", image: "cafe-1.jpg" },
    { key: "visited", name: "다녀온 곳", image: "forest.jpg" },
    { key: "unset", name: "방문 미설정", image: "gallery.jpg" },
    { key: "private", name: "나만 보기", image: "books.jpg" },
  ];
  return (
    <div className="ig-profile">
      <header className="ig-profile-header">
        <button
          className="ig-profile-avatar"
          aria-label="프로필 수정"
          onClick={openEdit}
        >
          <Avatar
            name={profile.nickname ?? profile.username}
            photo={profile.photo}
            large
          />
        </button>
        <div className="ig-profile-details">
          <div className="ig-profile-top">
            <h1>{profile.username}</h1>
            <button className="button secondary" onClick={openEdit}>
              프로필 편집
            </button>
            <button
              className="icon-button"
              aria-label="프로필 설정"
              onClick={openEdit}
            >
              <Settings2 size={24} />
            </button>
          </div>
          <div className="ig-profile-statline">
            <button onClick={() => showCollection("recorded")}>
              내 기록 <b>{recordedCount}</b>
            </button>
            <span>
              팔로워 <b>{profile.followerCount}</b>
            </span>
            <span>
              팔로잉 <b>{profile.followingCount}</b>
            </span>
          </div>
          <div className="ig-profile-description">
            <strong>{profile.nickname || profile.username}</strong>
            <p>{profile.bio || "내가 좋아하는 장소를 모으는 중."}</p>
            <span>
              {profile.visibility === "public" ? (
                <Globe size={12} />
              ) : (
                <LockKeyhole size={12} />
              )}{" "}
              {profile.visibility === "public"
                ? "공개 프로필"
                : "비공개 프로필"}
            </span>
          </div>
        </div>
      </header>
      <div className="ig-profile-highlights" aria-label="내 장소 모아보기">
        {highlights.map((h) => (
          <button
            key={h.key}
            className={filter === h.key ? "active" : ""}
            aria-pressed={filter === h.key}
            onClick={() => showCollection(view, h.key)}
          >
            <span>
              <img src={`/images/${h.image}`} alt="" />
            </span>
            <strong>{h.name}</strong>
          </button>
        ))}
      </div>
      <div
        className="ig-profile-grid-tabs"
        role="tablist"
        aria-label="프로필 장소 목록"
      >
        {[
          {
            key: "saved",
            label: "저장한 장소",
            icon: Bookmark,
            count: savedCount,
          },
          {
            key: "recorded",
            label: "내 기록",
            icon: Pencil,
            count: recordedCount,
          },
        ].map((item, index) => (
          <button
            type="button"
            role="tab"
            key={item.key}
            id={`profile-tab-${item.key}`}
            aria-selected={view === item.key}
            aria-controls="profile-collection"
            tabIndex={view === item.key ? 0 : -1}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            className={view === item.key ? "active" : ""}
            onClick={() => showCollection(item.key as "saved" | "recorded")}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
              e.preventDefault();
              selectTab(e.key === "Home" ? 0 : e.key === "End" ? 1 : 1 - index);
            }}
          >
            <item.icon size={14} />
            {item.label}
            <span className="profile-tab-count">{item.count}</span>
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="profile-collection"
        aria-labelledby={`profile-tab-${view}`}
      >
        <ProfilePlaces view={view} filter={filter} />
      </div>
      <button className="logout-button" onClick={() => setLogoutOpen(true)}>
        <LogOut size={16} />
        로그아웃
      </button>
      {logoutOpen && (
        <Modal title="로그아웃할까요?" onClose={() => setLogoutOpen(false)}>
          <p className="muted">
            저장한 장소와 기록은 그대로 남아요.
            <br />
            같은 계정으로 다시 로그인하면 이어서 볼 수 있어요.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setLogoutOpen(false)}
            >
              취소
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.logout();
                  await refresh();
                  router.push("/login");
                } catch (e) {
                  notify((e as Error).message, true);
                } finally {
                  setBusy(false);
                }
              }}
            >
              로그아웃
            </button>
          </div>
        </Modal>
      )}
      {editing && (
        <Modal title="나의 취향 소개하기" onClose={() => setEditing(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await api.patchProfile({
                  nickname: nickname.trim() || null,
                  bio: bio.trim() || null,
                  visibility,
                });
                await refresh();
                setEditing(false);
                notify("프로필을 수정했어요.");
              } catch (e) {
                notify((e as Error).message, true);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="form-field">
              사용자명
              <input value={`@${profile.username}`} disabled />
              <small>사용자명은 가입 후 변경할 수 없어요.</small>
            </label>
            <label className="form-field">
              닉네임
              <input
                value={nickname}
                maxLength={20}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="나를 부르는 이름"
              />
              <small className="char-count">{nickname.length}/20</small>
            </label>
            <label className="form-field">
              소개
              <textarea
                value={bio}
                maxLength={200}
                onChange={(e) => setBio(e.target.value)}
                placeholder="좋아하는 장소, 나만의 취향을 알려 주세요."
                rows={3}
              />
              <small className="char-count">{bio.length}/200</small>
            </label>
            <label className="form-field">
              프로필 공개 설정
              <span className="select-wrap">
                <Globe size={16} />
                <select
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(e.target.value as "public" | "private")
                  }
                >
                  <option value="public">공개 프로필</option>
                  <option value="private">비공개 프로필</option>
                </select>
                <ChevronDown size={16} />
              </span>
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setEditing(false)}
              >
                취소
              </button>
              <button className="button" type="submit" disabled={busy}>
                {busy ? "저장 중…" : "변경 사항 저장"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
