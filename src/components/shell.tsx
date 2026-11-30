"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Compass,
  LogOut,
  Map,
  PenLine,
  Search,
  UserRound,
  X,
  RotateCcw,
} from "lucide-react";
import { api, mockEngine } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";
import { usePlasurf } from "./provider";
import { Avatar, Loading, Modal } from "./ui";
import { PlacePicker } from "./place-picker";

const links = [
  { href: "/", label: "발견", icon: Compass },
  { href: "/feed", label: "지인의 기록", icon: UserRound },
  { href: "/map", label: "지도", icon: Map },
  { href: "/saved", label: "내 장소", icon: Bookmark },
];
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { ready, session, profile, refresh, notify } = usePlasurf();
  const [panel, setPanel] = useState<
    "search" | "notifications" | "guide" | null
  >(null);
  const [writing, setWriting] = useState(false);
  const [search, setSearch] = useState("");
  const [notifications, setNotifications] = useState<Schema["Notification"][]>(
    [],
  );
  const [busy, setBusy] = useState(false);
  const auth =
    ["/login", "/signup", "/auth/result"].includes(path) ||
    path.startsWith("/legal/");
  const editor = /^\/places\/[^/]+\/review$/.test(path);
  useEffect(() => {
    if (ready && !auth && session.state !== "authenticated")
      router.replace(session.state === "signupRequired" ? "/signup" : "/login");
  }, [ready, auth, session.state, router]);
  useEffect(() => {
    setPanel(null);
  }, [path]);
  async function logout() {
    await api.logout();
    await refresh();
    setPanel(null);
    router.push("/login");
  }
  if (auth) return <>{children}</>;
  if (!ready || session.state !== "authenticated")
    return (
      <div className="full-loading">
        <img src="/brand/logo.svg" alt="Plasurf" width={180} />
        <Loading text="나의 장소를 불러오는 중" />
      </div>
    );
  if (editor)
    return (
      <main className="review-fullscreen" id="main-content">
        {children}
      </main>
    );
  return (
    <div className="plasurf-app">
      <a href="#main-content" className="skip-link">
        본문으로 건너뛰기
      </a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" className="site-brand" aria-label="Plasurf 홈">
            <img src="/brand/logo.svg" alt="Plasurf" />
          </Link>
          <nav className="site-nav" aria-label="주요 메뉴">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={
                  (
                    l.href === "/"
                      ? path === "/" ||
                        path === "/explore" ||
                        path.startsWith("/places")
                      : path === l.href
                  )
                    ? "active"
                    : ""
                }
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="site-header-actions">
            <button
              className="header-search"
              onClick={() => setPanel("search")}
            >
              <Search size={17} />
              <span>어디로 가볼까요?</span>
            </button>
            <button
              className="icon-button header-notification"
              aria-label="알림"
              onClick={async () => {
                setPanel("notifications");
                setBusy(true);
                try {
                  setNotifications((await api.notifications()).items);
                } catch (e) {
                  notify((e as Error).message, true);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Bell size={21} />
            </button>
            <button
              className="button header-write"
              onClick={() => setWriting(true)}
            >
              <PenLine size={16} />
              <span>리뷰 쓰기</span>
            </button>
            <Link
              href="/profile"
              aria-label="내 프로필"
              className="header-profile"
            >
              <Avatar name={profile?.nickname ?? "나"} photo={profile?.photo} />
            </Link>
          </div>
        </div>
      </header>
      <main className="site-main" id="main-content">
        {children}
      </main>
      <footer className="site-footer">
        <span>© 2026 Plasurf</span>
        <span>장소를 모으다, 취향을 찾다.</span>
        <button onClick={() => setPanel("guide")}>체험 안내</button>
      </footer>
      <nav className="bottom-navigation" aria-label="모바일 주요 메뉴">
        <Link
          href="/"
          className={path === "/" || path === "/explore" ? "active" : ""}
        >
          <Compass size={21} />
          <span>발견</span>
        </Link>
        <Link href="/map" className={path === "/map" ? "active" : ""}>
          <Map size={21} />
          <span>지도</span>
        </Link>
        <button onClick={() => setWriting(true)} className="mobile-write">
          <PenLine size={22} />
          <span>리뷰 쓰기</span>
        </button>
        <Link href="/saved" className={path === "/saved" ? "active" : ""}>
          <Bookmark size={21} />
          <span>내 장소</span>
        </Link>
        <Link href="/profile" className={path === "/profile" ? "active" : ""}>
          <UserRound size={21} />
          <span>프로필</span>
        </Link>
      </nav>
      {writing && <PlacePicker onClose={() => setWriting(false)} />}{" "}
      {panel === "search" && (
        <Modal title="다음 장소 찾기" onClose={() => setPanel(null)}>
          <form
            className="search-input"
            onSubmit={(e) => {
              e.preventDefault();
              if (search.trim()) {
                router.push(`/explore?q=${encodeURIComponent(search.trim())}`);
                setPanel(null);
              }
            }}
          >
            <Search size={18} />
            <input
              aria-label="장소 이름 검색"
              value={search}
              maxLength={200}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="장소 이름으로 검색해 보세요"
              autoFocus
            />
            {search && (
              <button
                type="button"
                aria-label="검색어 지우기"
                onClick={() => setSearch("")}
              >
                <X size={16} />
              </button>
            )}
            <button type="submit" className="text-link">
              찾기
            </button>
          </form>
          <p className="search-suggestion-label">
            이런 이름으로 찾아볼 수 있어요
          </p>
          <div className="search-suggestions">
            {["오후", "성수", "서울", "페이지"].map((term) => (
              <button
                key={term}
                onClick={() => {
                  setSearch(term);
                  setPanel(null);
                  router.push(`/explore?q=${encodeURIComponent(term)}`);
                }}
              >
                {term}
              </button>
            ))}
          </div>
        </Modal>
      )}{" "}
      {panel === "notifications" && (
        <Modal title="나에게 온 소식" onClose={() => setPanel(null)}>
          {busy ? (
            <Loading />
          ) : notifications.length ? (
            notifications.map((n, i) => (
              <div className="notification-item" key={n.id}>
                <Avatar
                  name={n.actor?.nickname ?? "회원"}
                  photo={n.actor?.photo}
                  index={i}
                />
                <p>
                  <strong>{n.actor?.nickname ?? n.actor?.username}</strong>님이{" "}
                  {n.kind === "followerAdded"
                    ? "나를 팔로우하기 시작했어요."
                    : "팔로우 요청을 수락했어요."}
                  <small>
                    {new Date(n.createdAt).toLocaleDateString("ko-KR", {
                      timeZone: "Asia/Seoul",
                    })}
                  </small>
                </p>
              </div>
            ))
          ) : (
            <p className="muted">아직 새로운 소식이 없어요.</p>
          )}
        </Modal>
      )}{" "}
      {panel === "guide" && (
        <Modal title="Plasurf 화면 체험" onClose={() => setPanel(null)}>
          <p className="muted">
            장소를 둘러보고 저장하거나, 별도 작성 페이지에서 리뷰를 남겨보세요.
            저장과 메모, 방문 표시, 아이콘은 장소 상세에서 간단하게 바꿀 수
            있어요.
          </p>
          <div className="guide-actions">
            <Link href="/explore" onClick={() => setPanel(null)}>
              장소 찾아보기
            </Link>
            <button
              onClick={() => {
                setPanel(null);
                setWriting(true);
              }}
            >
              리뷰 작성해 보기
            </button>
            <button
              onClick={async () => {
                mockEngine().selectIdentity("new");
                await refresh();
                setPanel(null);
                router.push("/login?new=1");
              }}
            >
              신규 가입 체험 · 인증 코드 123456
            </button>
            <button
              onClick={async () => {
                try {
                  await logout();
                } catch (e) {
                  notify((e as Error).message, true);
                }
              }}
            >
              <LogOut size={16} />
              로그아웃
            </button>
            <button
              onClick={async () => {
                for (const key of Object.keys(window.localStorage)) {
                  if (key.startsWith("plasurf.review-draft.v1:"))
                    window.localStorage.removeItem(key);
                }
                mockEngine().reset();
                await refresh();
                setPanel(null);
                router.push("/");
                notify("데모 데이터를 초기화했어요.");
              }}
            >
              <RotateCcw size={16} />
              데모 데이터 초기화
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
