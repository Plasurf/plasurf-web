"use client";
import { Check, Loader2, X } from "lucide-react";
import styles from "./username-status.module.css";

/** The live answer of useUsernameCheck under a username field. */
export function UsernameStatus({ status }: { status: "idle" | "checking" | "available" | "taken" }) {
  if (status === "idle") return null;
  return (
    <span className={`${styles.status} ${styles[status]}`} role="status">
      {status === "checking" ? <Loader2 size={13} className={styles.spin} /> : status === "available" ? <Check size={13} /> : <X size={13} />}
      {status === "checking" ? "확인하는 중…" : status === "available" ? "쓸 수 있는 이름이에요." : "이미 쓰이고 있거나 잠시 쓸 수 없는 이름이에요."}
    </span>
  );
}
