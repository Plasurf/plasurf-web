"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Compass,
  LogOut,
  Map,
  Search,
  Sparkles,
  UserRound,
  UsersRound,
  X,
  RotateCcw,
  Route,
} from "lucide-react";
import { api, mockEngine } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";
import { usePlasurf } from "./provider";
import { Avatar, Loading, Modal } from "./ui";

const nav = [
  { href: "/", label: "발견하기", icon: Compass },
  { href: "/map", label: "지도로 보기", icon: Map },
  { href: "/feed", label: "지인의 발견", icon: UsersRound },
  { href: "/saved", label: "내 장소", icon: Bookmark },
  { href: "/profile", label: "내 프로필", icon: UserRound },
];
const flows = [
  {
    label: "장소를 발견하고 저장하기",
    copy: "이름 검색 · 장소 상세 · 내 장소에 저장",
    href: "/",
    api: "GET /places → GET /places/{id} → PATCH /me/place-records/{id}",
  },
  {
    label: "저장한 장소 다시 찾기",
    copy: "저장 목록 · 방문 상태 · 내 기록",
    href: "/saved",
    api: "GET /me/place-records?view=saved | recorded",
  },
  {
    label: "지도에서 장소 살펴보기",
    copy: "저장한 장소 · 지인이 저장한 장소",
    href: "/map",
    api: "목록의 좌표 재사용 · POST /map/places/query",
  },
  {
    label: "지인의 취향에서 발견하기",
    copy: "대표 기록 · 장소 상세 · 저장",
    href: "/feed",
    api: "GET /feed → GET /places/{id}/following-records",
  },
];
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { ready, session, profile, records, refresh, notify } = usePlasurf();
  const [flowOpen, setFlowOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    Schema["Notification"][] | null
  >(null);
  const [search, setSearch] = useState("");
  const [noticeBusy, setNoticeBusy] = useState(false);
  const authPage =
    path === "/login" ||
    path === "/signup" ||
    path === "/auth/result" ||
    path.startsWith("/legal/");
  useEffect(() => {
    if (ready && !authPage && session.state !== "authenticated")
      router.replace(session.state === "signupRequired" ? "/signup" : "/login");
  }, [ready, session.state, authPage, router]);
  useEffect(() => {
    setNotifications(null);
  }, [path]);
  async function logout() {
    try {
      await api.logout();
      await refresh();
      router.push("/login");
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  async function startSignup() {
    mockEngine().selectIdentity("new");
    await refresh();
    setFlowOpen(false);
    router.push("/login?new=1");
  }
  if (authPage) return <>{children}</>;
  if (!ready || session.state !== "authenticated")
    return (
      <div className="full-loading">
        <img src="/brand/logo.svg" alt="Plasurf" width={180} />
        <Loading text="당신의 취향을 불러오는 중" />
      </div>
    );
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        본문으로 건너뛰기
      </a>
      <aside className="sidebar">
        <Link href="/" className="brand">
          <img src="/brand/logo.svg" alt="Plasurf 홈" />
        </Link>
        <p className="sidebar-caption">장소를 모으다, 취향을 찾다.</p>
        <nav className="desktop-nav" aria-label="주요 메뉴">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item ${(item.href === "/" ? path === "/" || path.startsWith("/places") : path.startsWith(item.href)) ? "active" : ""}`}
            >
              <item.icon size={21} strokeWidth={1.8} />
              <span>{item.label}</span>
              {item.href === "/saved" && (
                <span className="nav-count">
                  {Object.values(records).filter((r) => r.saved).length}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-spark">
              <Sparkles size={18} />
            </span>
            <p>
              좋아하는 곳이 쌓이면,
              <br />
              <strong>나만의 지도가 돼요.</strong>
            </p>
            <span className="note-doodle">✳</span>
          </div>
          <button className="prototype-link" onClick={() => setFlowOpen(true)}>
            <Route size={17} />
            화면과 이용 흐름<span className="tiny-tag">PREVIEW</span>
          </button>
          <Link href="/profile" className="sidebar-profile">
            <Avatar name={profile?.nickname ?? "서퍼"} />
            <span>
              <strong>{profile?.nickname || profile?.username}</strong>
              <small>@{profile?.username}</small>
            </span>
            <ChevronRight size={16} />
          </Link>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="mobile-brand">
            <Link href="/">
              <img src="/brand/logo.svg" alt="Plasurf 홈" />
            </Link>
          </div>
          <form
            className="global-search"
            onSubmit={(e) => {
              e.preventDefault();
              if (search.trim()) {
                router.push(`/?q=${encodeURIComponent(search.trim())}`);
                setSearch("");
              }
            }}
          >
            <Search size={18} />
            <input
              aria-label="장소 이름 검색"
              placeholder="어떤 장소를 찾고 있나요?"
              value={search}
              maxLength={200}
              onChange={(e) => setSearch(e.target.value)}
            />
            <kbd>검색</kbd>
          </form>
          <div className="topbar-actions">
            <button
              className="location-button"
              onClick={() => router.push("/map")}
            >
              <Map size={16} />
              서울, 성수
              <ChevronDown size={14} />
            </button>
            <div className="notification-wrap">
              <button
                className="icon-button bell"
                aria-label="알림 보기"
                onClick={async () => {
                  if (notifications) {
                    setNotifications(null);
                    return;
                  }
                  setNoticeBusy(true);
                  try {
                    setNotifications((await api.notifications()).items);
                  } catch (e) {
                    notify((e as Error).message, true);
                  } finally {
                    setNoticeBusy(false);
                  }
                }}
                disabled={noticeBusy}
              >
                <Bell size={21} />
                <span />
              </button>
              {notifications && (
                <div className="notification-panel">
                  <div className="panel-heading">
                    <h3>알림</h3>
                    <button
                      className="icon-button"
                      aria-label="알림 닫기"
                      onClick={() => setNotifications(null)}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {!notifications.length && (
                    <p className="muted">아직 새로운 알림이 없어요.</p>
                  )}
                  {notifications.map((n, i) => (
                    <div className="notification-item" key={n.id}>
                      <Avatar name={n.actor?.nickname ?? "회원"} index={i} />
                      <p>
                        <strong>{n.actor?.nickname ?? "회원"}</strong>님이{" "}
                        {n.kind === "followerAdded"
                          ? "나를 팔로우하기 시작했어요."
                          : "팔로우 요청을 수락했어요."}
                        <small>
                          {new Date(n.createdAt).toLocaleDateString("ko-KR", {
                            timeZone: "Asia/Seoul",
                            month: "long",
                            day: "numeric",
                          })}
                        </small>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <Link
              className="header-avatar"
              href="/profile"
              aria-label="내 프로필"
            >
              <Avatar name={profile?.nickname ?? "서퍼"} />
            </Link>
          </div>
        </header>
        <main
          id="main-content"
          className={
            path === "/map" ? "main-content map-content" : "main-content"
          }
        >
          {children}
        </main>
        <footer className="footer">
          <span>© Plasurf</span>
          <span>좋아하는 장소로 이어지는 일상</span>
          <button onClick={() => setFlowOpen(true)}>화면 미리보기</button>
        </footer>
      </div>
      <nav className="mobile-nav" aria-label="모바일 주요 메뉴">
        {nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={
              (
                item.href === "/"
                  ? path === "/" || path.startsWith("/places")
                  : path.startsWith(item.href)
              )
                ? "active"
                : ""
            }
          >
            <item.icon size={21} />
            <span>
              {item.label === "내 프로필"
                ? "프로필"
                : item.label === "지도로 보기"
                  ? "지도"
                  : item.label === "지인의 발견"
                    ? "지인"
                    : item.label}
            </span>
          </Link>
        ))}
      </nav>
      {flowOpen && (
        <Modal
          title="Plasurf 화면 미리보기"
          onClose={() => setFlowOpen(false)}
          wide
        >
          <p className="muted flow-intro">
            명세의 API 흐름을 바탕으로 만든 프로토타입이에요. 실제 외부
            인증·메일 발송 없이 화면을 체험할 수 있어요.
          </p>
          <div className="flow-list">
            {flows.map((f, i) => (
              <Link
                key={f.href}
                href={f.href}
                onClick={() => setFlowOpen(false)}
              >
                <span className="flow-number">{i + 1}</span>
                <span>
                  <strong>{f.label}</strong>
                  <small>{f.copy}</small>
                  <code>{f.api}</code>
                </span>
                <ChevronRight size={18} />
              </Link>
            ))}
          </div>
          <div className="flow-auth">
            <h3>인증 흐름도 체험해 보세요</h3>
            <p>
              신규 가입은 이메일 확인·프로필·필수 동의로 이어져요.
              <br />
              로그아웃 후 다시 로그인하면 저장한 장소가 유지돼요.
            </p>
            <div className="flow-buttons">
              <button className="button secondary" onClick={startSignup}>
                신규 가입 체험
              </button>
              <button
                className="button secondary"
                onClick={() => {
                  setFlowOpen(false);
                  logout();
                }}
              >
                <LogOut size={16} />
                로그아웃
              </button>
            </div>
          </div>
          <button
            className="reset-button"
            onClick={async () => {
              mockEngine().reset();
              await refresh();
              setFlowOpen(false);
              router.push("/");
              notify("처음의 데모 데이터로 돌아왔어요.");
            }}
          >
            <RotateCcw size={14} />
            데모 데이터 초기화
          </button>
        </Modal>
      )}
    </div>
  );
}
