"use client";
import Link from "next/link";
import { Compass, Home } from "lucide-react";
import type { MyProfile } from "@/lib/data/types";
import { Avatar } from "@/shared/ui/components";

const navigation = [
  { href: "/", label: "홈", icon: Home },
  { href: "/explore", label: "장소 탐색", icon: Compass },
];

const isHome = (path: string) => path === "/" || path === "/feed";

/** The sidebar's main menu: home, explore and my profile. */
export function DesktopNav({ path, profile }: { path: string; profile: MyProfile }) {
  const home = isHome(path);
  function isActive(href: string) {
    return href === "/" ? home : path.startsWith(href);
  }
  return (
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
  );
}

/** The bottom bar on phones. */
export function MobileNav({ path, profile }: { path: string; profile: MyProfile }) {
  const home = isHome(path);
  return (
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
  );
}
