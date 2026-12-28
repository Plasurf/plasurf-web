"use client";

import Link from "next/link";
import { routes } from "@/shared/routes";
import { Compass, LogIn } from "lucide-react";
import { rememberReturnPath } from "@/features/auth/return-path";
import styles from "./app-shell.module.css";

/** Login, coming back to the page the guest was on. */
export function GuestLoginLink({ className, children, label = "로그인" }: {
  className?: string;
  children?: React.ReactNode;
  label?: string;
}) {
  return (
    <Link
      href="/login"
      className={className}
      aria-label={label}
      onClick={() => rememberReturnPath(`${window.location.pathname}${window.location.search}`)}
    >
      {children ?? label}
    </Link>
  );
}

/**
 * The shell for guests on public pages (policy: 비회원은 공용 장소 검색과 지도·상세의
 * 공용 장소 정보를 이용). Only explore and login are offered; everything about
 * people and records needs an account.
 */
export function GuestShell({ path, children }: { path: string; children: React.ReactNode }) {
  const exploring = path === "/explore";
  return (
    <div id="app-shell" className={`app-shell shell-app guest-shell ${styles.root}`}>
      <a href="#main-content" className="skip-link">
        본문으로 건너뛰기
      </a>
      <aside className="sidebar">
        <Link href="/explore" className="shell-brand" aria-label="Plasurf 장소 탐색">
          <img className="plasurf-logo" src="/brand/logo.svg" alt="Plasurf" width={150} height={45} />
          <img className="shell-compact-logo" src="/brand/symbol.svg" alt="" width={30} height={30} />
        </Link>
        <nav className="desktop-nav" aria-label="주요 메뉴">
          <Link
            href="/explore"
            className={`nav-item ${exploring ? "active" : ""}`}
            aria-current={exploring ? "page" : undefined}
            aria-label="장소 탐색"
          >
            <Compass size={26} strokeWidth={1.7} />
            <span>장소 탐색</span>
          </Link>
          <GuestLoginLink className="nav-item">
            <LogIn size={26} strokeWidth={1.7} />
            <span>로그인</span>
          </GuestLoginLink>
        </nav>
        <p className={styles.guestNote}>로그인하면 장소를 저장하고 지인의 기록을 볼 수 있어요.</p>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <Link href="/explore" className="plasurf-mobile-brand" aria-label="Plasurf 장소 탐색">
            <img src="/brand/logo.svg" alt="Plasurf" width={128} height={38} />
          </Link>
          <GuestLoginLink className={`button ${styles.guestLogin}`} />
        </header>
        <main id="main-content" className="main-content">
          {children}
        </main>
        <footer className="footer">
          <span>© 2026 PLASURF</span>
          <span>장소를 모으다, 취향을 찾다.</span>
          <Link href={routes.privacy()} className="footer-link">개인정보 처리방침</Link>
        </footer>
      </div>
      <nav className="mobile-nav" aria-label="모바일 주요 메뉴">
        <Link href="/explore" aria-label="장소 탐색" className={exploring ? "active" : ""}>
          <Compass size={26} />
        </Link>
        <GuestLoginLink label="로그인">
          <LogIn size={26} />
        </GuestLoginLink>
      </nav>
    </div>
  );
}
