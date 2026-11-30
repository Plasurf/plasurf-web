"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Flag,
  Globe,
  LockKeyhole,
  LogOut,
  Pencil,
  Settings2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { usePlasurf } from "@/components/provider";
import { Avatar, Loading, Modal, PlaceCard } from "@/components/ui";
import { places } from "@/lib/mock/data";

export default function ProfilePage() {
  const { profile, records, refresh, notify } = usePlasurf();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [busy, setBusy] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  if (!profile) return <Loading />;
  const saved = Object.values(records).filter((r) => r.saved);
  const recent = places.filter((p) => records[p.id]?.saved).slice(0, 4);
  return (
    <div className="profile-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">A LITTLE MORE ABOUT YOU</span>
          <h1>
            내 프로필<span className="heading-dot">.</span>
          </h1>
          <p>내가 좋아하는 곳들이 나를 말해 줘요.</p>
        </div>
        <button
          className="icon-button outline"
          aria-label="프로필 수정"
          onClick={() => {
            setNickname(profile.nickname ?? "");
            setBio(profile.bio ?? "");
            setVisibility(profile.visibility);
            setEditing(true);
          }}
        >
          <Settings2 size={19} />
        </button>
      </div>
      <section className="profile-card">
        <div className="profile-cover">
          <span>
            COLLECT PLACES.
            <br />
            <b>FIND YOURSELF.</b>
          </span>
          <div className="cover-flower">✳</div>
          <div className="cover-wave" />
        </div>
        <div className="profile-info">
          <Avatar name={profile.nickname ?? profile.username} large />
          <div className="profile-name-row">
            <div>
              <h2>{profile.nickname || profile.username}</h2>
              <p>@{profile.username}</p>
            </div>
            <button
              className="button secondary small"
              onClick={() => {
                setNickname(profile.nickname ?? "");
                setBio(profile.bio ?? "");
                setVisibility(profile.visibility);
                setEditing(true);
              }}
            >
              <Pencil size={15} />
              프로필 수정
            </button>
          </div>
          <p className="profile-bio">
            {profile.bio || "나의 취향을 소개하는 한마디를 남겨 보세요."}
          </p>
          <div className="profile-meta">
            <span>
              {profile.visibility === "public" ? (
                <Globe size={14} />
              ) : (
                <LockKeyhole size={14} />
              )}{" "}
              {profile.visibility === "public"
                ? "공개 프로필"
                : "비공개 프로필"}
            </span>
            <span>
              팔로워 <b>{profile.followerCount}</b>
            </span>
            <span>
              팔로잉 <b>{profile.followingCount}</b>
            </span>
          </div>
        </div>
      </section>
      <div className="profile-stats">
        <Link href="/saved">
          <Bookmark size={22} />
          <strong>{saved.length}</strong>
          <span>저장한 장소</span>
          <ChevronRight size={16} />
        </Link>
        <Link href="/saved?view=recorded">
          <Pencil size={22} />
          <strong>
            {
              Object.values(records).filter((r) => r.representativeRecord)
                .length
            }
          </strong>
          <span>남긴 대표 기록</span>
          <ChevronRight size={16} />
        </Link>
        <Link href="/saved">
          <Check size={22} />
          <strong>
            {
              Object.values(records).filter((r) => r.visitStatus === "visited")
                .length
            }
          </strong>
          <span>다녀온 장소</span>
          <ChevronRight size={16} />
        </Link>
      </div>
      <section className="profile-places">
        <div className="section-heading">
          <div>
            <h2>내 취향의 조각들</h2>
            <p>다시 꺼내 보고 싶은 장소들이에요.</p>
          </div>
          <Link href="/saved" className="text-link">
            전체 보기
            <ChevronRight size={15} />
          </Link>
        </div>
        {recent.length ? (
          <div className="place-grid">
            {recent.map((p) => (
              <PlaceCard key={p.id} place={p} />
            ))}
          </div>
        ) : (
          <div className="profile-empty">
            <Flag size={25} />
            <p>마음에 드는 장소를 저장해 나만의 취향을 모아 보세요.</p>
            <Link href="/" className="text-link">
              장소 둘러보기
            </Link>
          </div>
        )}
      </section>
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
