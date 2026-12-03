"use client";
import styles from "./app-shell.module.css";
import { useAuthState } from "@/features/auth/hooks";
import { useMyProfile } from "@/features/profiles/queries";
import { useRefreshSession } from "@/features/auth/hooks";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Compass, Bell, Home, LogOut, Menu, RotateCcw, Route, Search, PenLine, SquarePlus, UserRound } from "lucide-react";
import { accounts } from "@/lib/data/accounts";
import { mockMode } from "@/lib/api/runtime";
import { demoControls } from "@/lib/demo";
import { useNotifications } from "@/features/notifications/queries";
import { NotificationItem, UnreadBadge } from "@/features/notifications/components/notification-item";
import { isPublicPath } from "@/features/auth/return-path";
import { GuestShell } from "./guest-shell";
import { useUIStore } from "@/shared/ui/provider";
import { Avatar, Loading, Modal } from "@/shared/ui/components";
import { CreateMenu } from "@/features/posts/components/create-menu";
import { SearchDrawer } from "./search-drawer";

const navigation = [
  { href: "/", label: "홈", icon: Home },
  { href: "/explore", label: "장소 탐색", icon: Compass },
];
const flows = [
  {
    label: "장소를 발견하고 저장하기",
    copy: "추천 둘러보기 · 검색 · 장소 상세 · 북마크",
    href: "/explore",
    api: "GET /places → GET /places/{id} → PATCH /me/place-records/{id}",
  },
  {
    label: "프로필에서 내 장소 다시 찾기",
    copy: "저장 목록 · 내 기록 · 검색 · 지도",
    href: "/profile?view=saved",
    api: "GET /me/place-records?view=saved | recorded",
  },
  {
    label: "홈 지도에서 주변 찾기",
    copy: "주변 지인 장소 · 새 기록·인기 · 지역 이름 검색",
    href: "/?view=map",
    api: "POST /map/places/query (following | search)",
  },
  {
    label: "팔로잉의 기록 읽기",
    copy: "게시글 · 장소 리뷰 · 장소 상세",
    href: "/feed",
    api: "GET /feed → GET /places/{id}/following-records",
  },
];

function ShellTools({
  searchOpen,
  creating,
  notificationsOpen,
  unreadCount,
  onSearch,
  onCreate,
  onNotifications,
}: {
  searchOpen: boolean;
  creating: boolean;
  notificationsOpen: boolean;
  unreadCount: number;
  onSearch: () => void;
  onCreate: () => void;
  onNotifications: () => void;
}) {
  return (
    <div className="shell-tools" role="group" aria-label="빠른 도구">
      <button
        type="button"
        className="icon-button"
        aria-label="검색"
        title="검색"
        aria-haspopup="dialog"
        aria-expanded={searchOpen}
        onClick={onSearch}
      >
        <Search size={23} strokeWidth={1.7} />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={mockMode ? "새로 만들기" : "리뷰 쓰기"}
        title={mockMode ? "새로 만들기" : "리뷰 쓰기"}
        aria-haspopup="dialog"
        aria-expanded={creating}
        onClick={onCreate}
      >
        <PenLine size={23} strokeWidth={1.7} />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={unreadCount ? `알림, 읽지 않은 알림 ${unreadCount}개` : "알림"}
        title="알림"
        aria-haspopup="dialog"
        aria-expanded={notificationsOpen}
        onClick={onNotifications}
        style={{ position: "relative" }}
      >
        <Bell size={23} strokeWidth={1.7} />
        <UnreadBadge count={unreadCount} />
      </button>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const profileQuery = useMyProfile();
  const profile = profileQuery.data;
  const refresh = useRefreshSession();
  const notify = useUIStore((state) => state.notify);
  const { ready, session } = useAuthState();
  const utility = useUIStore((state) => state.utility);
  const setUtility = useUIStore((state) => state.setUtility);
  const creating = useUIStore((state) => state.creating);
  const setCreating = useUIStore((state) => state.setCreating);
  const flowOpen = useUIStore((state) => state.flowOpen);
  const setFlowOpen = useUIStore((state) => state.setFlowOpen);
  const notices = useNotifications();
  const notifications = notices.data?.items ?? [];
  const unreadCount = notices.data?.unreadCount ?? 0;
  const noticeBusy = notices.isPending;
  const [placeSearch, setPlaceSearch] = useState("");
  const authPage =
    ["/login", "/signup", "/auth/result"].includes(path) ||
    path.startsWith("/legal/");
  const home = path === "/" || path === "/feed";
  const editor = path === "/posts/new" || /^\/places\/[^/]+\/(review|posts\/new)$/.test(path);
  // Guests may browse public pages (explore, a place's page); the rest asks to log in.
  const guest = ready && session.state === "anonymous" && isPublicPath(path);
  useEffect(() => {
    if (ready && !authPage && !guest && session.state !== "authenticated")
      router.replace(session.state === "signupRequired" ? "/signup" : "/login");
  }, [ready, session.state, authPage, guest, router]);
  useEffect(() => {
    setUtility(null);
  }, [path]);
  async function logout() {
    try {
      setUtility(null);
      await accounts.logout();
      await refresh();
      router.push("/login");
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  async function startSignup() {
    await demoControls.selectIdentity("new");
    setUtility(null);
    await refresh();
    setFlowOpen(false);
    router.push("/login?new=1");
  }
  function openNotifications() {
    setUtility("notifications");
    // Fresh list on open; listing does not mark anything read.
    void notices.refetch();
  }
  function isActive(href: string) {
    return href === "/" ? home : path.startsWith(href);
  }
  if (authPage) return <>{children}</>;
  if (guest) return <GuestShell path={path}>{children}</GuestShell>;
  if (profileQuery.error && session.state === "authenticated")
    return (
      <div className="full-loading">
        <p role="alert">{profileQuery.error.message}</p>
        <button className="button secondary" onClick={() => void profileQuery.refetch()}>
          다시 시도
        </button>
      </div>
    );
  if (!ready || session.state !== "authenticated" || !profile)
    return (
      <div className="full-loading">
        <img
          className="plasurf-logo"
          src="/brand/logo.svg"
          alt="Plasurf"
          width={150}
          height={45}
        />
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
    <div id="app-shell" className={`app-shell ig-app ${styles.root}`}>
      <a href="#main-content" className="skip-link">
        본문으로 건너뛰기
      </a>
      <aside className="sidebar">
        <Link href="/" className="ig-brand" aria-label="Plasurf 홈">
          <img
            className="plasurf-logo"
            src="/brand/logo.svg"
            alt="Plasurf"
            width={150}
            height={45}
          />
          <img
            className="ig-compact-logo"
            src="/brand/symbol.svg"
            alt=""
            width={30}
            height={30}
          />
        </Link>
        <div className="sidebar-tools">
          <ShellTools
            searchOpen={utility === "search"}
            creating={creating}
            notificationsOpen={utility === "notifications"}
            unreadCount={unreadCount}
            onSearch={() => setUtility("search")}
            onCreate={() => setCreating(true)}
            onNotifications={() => void openNotifications()}
          />
        </div>
        <nav className="desktop-nav" aria-label="주요 메뉴">
          <Link
            href="/"
            className={`nav-item ${home ? "active" : ""}`}
            aria-current={home ? "page" : undefined}
            aria-label="홈"
          >
            <Home
              size={26}
              fill={home ? "currentColor" : "none"}
              strokeWidth={1.7}
            />
            <span>홈</span>
          </Link>
          {navigation.slice(1).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item ${isActive(item.href) ? "active" : ""}`}
              aria-current={isActive(item.href) ? "page" : undefined}
              aria-label={item.label}
            >
              <item.icon size={26} strokeWidth={1.7} />
              <span>{item.label}</span>
            </Link>
          ))}
          <Link
            href="/profile"
            className={`nav-item ${path === "/profile" ? "active" : ""}`}
            aria-current={path === "/profile" ? "page" : undefined}
            aria-label="프로필"
          >
            <Avatar name={profile?.nickname ?? "나"} photo={profile?.photo} />
            <span>프로필</span>
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <button
            className="nav-item ig-more-button"
            onClick={() => setUtility("more")}
            aria-label="더 보기"
          >
            <Menu size={26} strokeWidth={1.7} />
            <span>더 보기</span>
          </button>
          <button
            className="ig-sidebar-preview"
            onClick={() => setFlowOpen(true)}
          >
            Plasurf 화면 미리보기
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <Link
            href="/"
            className="plasurf-mobile-brand"
            aria-label="Plasurf 홈"
          >
            <img
              src="/brand/logo.svg"
              alt="Plasurf"
              width={128}
              height={38}
            />
          </Link>
          <ShellTools
            searchOpen={utility === "search"}
            creating={creating}
            notificationsOpen={utility === "notifications"}
            unreadCount={unreadCount}
            onSearch={() => setUtility("search")}
            onCreate={() => setCreating(true)}
            onNotifications={() => void openNotifications()}
          />
        </header>
        <main
          id="main-content"
          className={`main-content ${home ? "ig-home-page" : ""} `}
        >
          {children}
        </main>
        <footer className="footer">
          <span>© 2026 PLASURF</span>
          <span>장소를 모으다, 취향을 찾다.</span>
          <button onClick={() => setFlowOpen(true)}>화면과 이용 흐름</button>
        </footer>
      </div>
      <nav className="mobile-nav" aria-label="모바일 주요 메뉴">
        <Link href="/" aria-label="홈" className={home ? "active" : ""}>
          <Home size={26} fill={home ? "currentColor" : "none"} />
        </Link>
        <Link
          href="/explore"
          aria-label="탐색"
          className={path === "/explore" ? "active" : ""}
        >
          <Compass size={26} />
        </Link>
        <Link
          href="/profile"
          aria-label="프로필"
          className={path === "/profile" ? "active" : ""}
        >
          <Avatar name={profile?.nickname ?? "나"} photo={profile?.photo} />
        </Link>
      </nav>
      {utility === "search" && (
        <SearchDrawer
          viewerId={profile.id}
          placeSearch={placeSearch}
          onPlaceSearchChange={setPlaceSearch}
          onClose={() => setUtility(null)}
        />
      )}
      {utility === "notifications" && (
        <Modal title="알림" side onClose={() => setUtility(null)}>
          {notices.error ? (
            <p className="field-error" role="alert">
              {notices.error.message}
            </p>
          ) : noticeBusy ? (
            <Loading text="알림을 불러오는 중" />
          ) : !notifications.length ? (
            <p className="muted">아직 새로운 알림이 없어요.</p>
          ) : (
            <>
              <h3 className="ig-notification-title">최근 알림</h3>
              {notifications.map((n, i) => (
                <NotificationItem key={n.id} notification={n} index={i} />
              ))}
            </>
          )}
        </Modal>
      )}
      {utility === "more" && (
        <Modal title="더 보기" onClose={() => setUtility(null)}>
          <div className="ig-action-list">
            <Link href="/profile" onClick={() => setUtility(null)}>
              <UserRound size={19} />
              프로필 설정
            </Link>
            <button
              onClick={() => {
                setUtility(null);
                setFlowOpen(true);
              }}
            >
              <Route size={19} />
              화면과 이용 흐름
            </button>
            <button onClick={startSignup}>
              <SquarePlus size={19} />새 계정 가입 체험
            </button>
            <button onClick={logout}>
              <LogOut size={19} />
              로그아웃
            </button>
          </div>
          <p className="ig-version-note">
            장소를 모으다, 취향을 찾다 · Plasurf
          </p>
        </Modal>
      )}
      {creating && <CreateMenu onClose={() => setCreating(false)} />}
      {flowOpen && (
        <Modal
          title="Plasurf 화면 미리보기"
          onClose={() => setFlowOpen(false)}
          wide
        >
          <p className="muted flow-intro">
            깃발은 ‘가고 싶어요’, 북마크는 장소 저장, 메모는 나만 보기로
            연결돼요. 리뷰 쓰기는 별도의 넓은 작성 페이지에서 진행해요.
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
              </Link>
            ))}
          </div>
          <div className="flow-auth">
            <h3>가입과 재로그인도 체험해 보세요</h3>
            <p>
              화면 체험용 이메일 인증 코드는 123456이에요. 로그아웃 후 다시
              로그인하면 저장한 장소가 유지돼요.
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
                로그아웃
              </button>
            </div>
          </div>
          <button
            className="reset-button"
            onClick={async () => {
              for (const key of Object.keys(window.localStorage)) {
                if (key.startsWith("plasurf.review-draft.v1:"))
                  window.localStorage.removeItem(key);
              }
              await demoControls.reset();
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
