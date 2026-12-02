"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft } from "lucide-react";
import styles from "./home.module.css";

export function PlaceFeedScreen({
  children,
  onBack,
}: {
  children: ReactNode;
  onBack: () => void;
}) {
  const [host, setHost] = useState<HTMLElement>();
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    setHost(document.body);
  }, []);

  useLayoutEffect(() => {
    if (!host) return;
    const shell = document.getElementById("app-shell");
    const previousFocus = document.activeElement;
    const wasInert = shell?.inert ?? false;
    const hidden = shell?.getAttribute("aria-hidden");
    heading.current?.focus({ preventScroll: true });
    if (shell) {
      shell.inert = true;
      shell.setAttribute("aria-hidden", "true");
    }

    return () => {
      if (shell) {
        shell.inert = wasInert;
        if (hidden == null) shell.removeAttribute("aria-hidden");
        else shell.setAttribute("aria-hidden", hidden);
      }
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [host]);

  if (!host) return null;

  return createPortal(
    <main className={styles.stackScreen} aria-labelledby="place-feed-screen-title">
      <header className={styles.stackHeader}>
        <button type="button" className="icon-button" aria-label="지도로 돌아가기" onClick={onBack}>
          <ChevronLeft size={24} />
        </button>
        <h1 id="place-feed-screen-title" ref={heading} tabIndex={-1}>장소 피드</h1>
      </header>
      <div className={styles.stackContent}>{children}</div>
    </main>,
    host,
  );
}
