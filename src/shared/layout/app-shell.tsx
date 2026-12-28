"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { routes } from "@/shared/routes";
import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { useAuthState, useRefreshSession } from "@/features/auth/hooks";
import { isPublicPath } from "@/features/auth/return-path";
import { NotificationsPanel } from "@/features/notifications/components/notifications-panel";
import { useNotifications } from "@/features/notifications/queries";
import { CreateMenu } from "@/features/posts/components/create-menu";
import { useMyProfile } from "@/features/profiles/queries";
import { accounts } from "@/lib/data/accounts";
import { notePath } from "@/shared/navigation";
import { LoadError, Loading } from "@/shared/ui/components";
import { useUIStore } from "@/shared/ui/provider";
import styles from "./app-shell.module.css";
import { GuestShell } from "./guest-shell";
import { MoreMenu } from "./more-menu";
import { SearchDrawer } from "./search-drawer";
import { DesktopNav, MobileNav } from "./shell-navigation";
import { ShellTools } from "./shell-tools";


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
  const notices = useNotifications();
  const unreadCount = notices.data?.unreadCount ?? 0;
  const [placeSearch, setPlaceSearch] = useState("");
  const authPage =
    ["/login", "/signup", "/auth/result", "/auth/oauth/result", "/account/recovery", "/password/forgot", "/password/reset"].includes(path) ||
    path.startsWith("/legal/");
  const home = path === "/" || path === "/feed";
  const editor = path === "/posts/new" || /^\/places\/[^/]+\/(review|posts\/new|posts\/[^/]+\/edit)$/.test(path);
  // Guests may browse public pages (explore, a place's page); the rest asks to
  // log in. A sign-up left half way (its session lasts 30 minutes) browses as a
  // guest too; member pages send it back to the sign-up.
  const guest = ready && session.state !== "authenticated" && isPublicPath(path);
  useEffect(() => {
    if (ready && !authPage && !guest && session.state !== "authenticated")
      router.replace(session.state === "signupRequired" ? "/signup" : "/login");
  }, [ready, session.state, authPage, guest, router]);
  useEffect(() => {
    setUtility(null);
    notePath(path);
  }, [path, setUtility]);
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
  function openNotifications() {
    setUtility("notifications");
    // Fresh list on open; listing does not mark anything read.
    void notices.refetch();
  }
  if (authPage) return <>{children}</>;
  if (guest) return <GuestShell path={path}>{children}</GuestShell>;
  if (profileQuery.error && session.state === "authenticated")
    return (
      <LoadError className="full-loading" message={profileQuery.error.message} button="secondary" retrying={profileQuery.isFetching} onRetry={() => void profileQuery.refetch()} />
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
    <div id="app-shell" className={`app-shell shell-app ${styles.root}`}>
      <a href="#main-content" className="skip-link">
        본문으로 건너뛰기
      </a>
      <aside className="sidebar">
        <Link href="/" className="shell-brand" aria-label="Plasurf 홈">
          <img
            className="plasurf-logo"
            src="/brand/logo.svg"
            alt="Plasurf"
            width={150}
            height={45}
          />
          <img
            className="shell-compact-logo"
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
        <DesktopNav path={path} profile={profile} />
        <div className="sidebar-bottom">
          <button
            className="nav-item shell-more-button"
            onClick={() => setUtility("more")}
            aria-label="더 보기"
          >
            <Menu size={26} strokeWidth={1.7} />
            <span>더 보기</span>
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
          className={`main-content ${home ? "home-main" : ""} `}
        >
          {children}
        </main>
        <footer className="footer">
          <span>© 2026 PLASURF</span>
          <span>장소를 모으다, 취향을 찾다.</span>
          <Link href={routes.privacy()} className="footer-link">개인정보 처리방침</Link>
        </footer>
      </div>
      <MobileNav path={path} profile={profile} />
      {utility === "search" && (
        <SearchDrawer
          viewerId={profile.id}
          placeSearch={placeSearch}
          onPlaceSearchChange={setPlaceSearch}
          onClose={() => setUtility(null)}
        />
      )}
      {utility === "notifications" && <NotificationsPanel onClose={() => setUtility(null)} />}
      {utility === "more" && (
        <MoreMenu onClose={() => setUtility(null)} onLogout={logout} />
      )}
      {creating && <CreateMenu onClose={() => setCreating(false)} />}
    </div>
  );
}
