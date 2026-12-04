"use client";
import layoutStyles from "./auth-layout.module.css";
import { type ReactNode } from "react";
import Link from "next/link";

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className={`auth-layout ${layoutStyles.root}`}>
      <aside className="auth-visual">
        <Link href="/" className="auth-plasurf-brand">
          <img src="/brand/logo.svg" alt="Plasurf" />
        </Link>
        <div className="auth-place-photo">
          <img src="/images/cafe-1.jpg" alt="좋아하는 장소에서 보내는 오후" />
          <span>
            장소를 모으다.
            <br />
            취향을 찾다.
          </span>
        </div>
        <p>좋아하는 곳들이 모여, 나만의 지도가 되니까.</p>
      </aside>
      <main className="auth-form-side">
        <Link href="/" className="auth-mobile-brand">
          <img src="/brand/logo.svg" alt="Plasurf" />
        </Link>
        {children}
        <p className="auth-preview-label">
          Plasurf 화면 체험 · 이 브라우저에만 저장되는 데모
        </p>
      </main>
    </div>
  );
}
