"use client";

import { MessageCircle } from "lucide-react";
import type { OAuthProvider } from "@/lib/data/types";
import { PROVIDER_NAME } from "../providers";
import styles from "./provider-button.module.css";

/** A provider's sign-in button in its brand colours. */
export function ProviderButton({ provider, label, busy, onClick }: {
  provider: OAuthProvider;
  label?: string;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={`${styles.button} ${styles[provider]}`} disabled={busy} onClick={onClick}>
      <span className={styles.mark} aria-hidden="true">
        {provider === "kakao" ? <MessageCircle size={19} fill="currentColor" /> : provider === "naver" ? "N" : "G"}
      </span>
      {label ?? `${PROVIDER_NAME[provider]}로 계속하기`}
    </button>
  );
}
