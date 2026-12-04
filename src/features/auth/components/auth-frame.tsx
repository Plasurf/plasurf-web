"use client";
import layoutStyles from "./auth-layout.module.css";
import styles from "./auth-frame.module.css";
import { type ReactNode } from "react";
import Link from "next/link";

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className={`${styles.frame} ${layoutStyles.root}`}>
      <aside className={styles.visual} aria-hidden="true">
        <img src="/images/cafe-1.jpg" alt="" />
        <p className={styles.tagline}>
          <strong>장소를 모으다.<br />취향을 찾다.</strong>
          <span>좋아하는 곳들이 모여, 나만의 지도가 되니까.</span>
        </p>
      </aside>
      <main className={styles.side}>
        <div className={styles.content}>
          <Link href="/" className={styles.brand}>
            <img src="/brand/logo.svg" alt="Plasurf" />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
