"use client";
import styles from "./primitives.module.css";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, Coffee, Compass, Dumbbell, Flag, GraduationCap, Heart, MapPin, Palette, Plane, Scissors, ShoppingBag, Star, Stethoscope, Trees, Utensils, Wine, X } from "lucide-react";

/**
 * The icon for an icon code (Category.iconCode or a saved-place icon), not a
 * category code. Unknown codes fall back to a map pin.
 */
export function TypeIcon({ type, size = 20 }: { type: string; size?: number }) {
  const Icon =
    (
      {
        coffee: Coffee,
        utensils: Utensils,
        book: BookOpen,
        palette: Palette,
        wine: Wine,
        trees: Trees,
        "shopping-bag": ShoppingBag,
        scissors: Scissors,
        dumbbell: Dumbbell,
        plane: Plane,
        stethoscope: Stethoscope,
        "graduation-cap": GraduationCap,
        "map-pin": MapPin,
        heart: Heart,
        star: Star,
        flag: Flag,
      } as Record<string, typeof Coffee>
    )[type] ?? MapPin;
  return <Icon size={size} strokeWidth={1.8} />;
}
export function Avatar({
  name,
  index = 0,
  large = false,
  photo,
}: {
  name: string;
  index?: number;
  large?: boolean;
  photo?: { url: string } | null;
}) {
  // A photo that fails to load shows the default (the initial) instead.
  const [failed, setFailed] = useState<string>();
  const shown = photo && failed !== photo.url ? photo : null;
  return (
    <span
      className={`${styles.root} avatar avatar-${index % 4} ${large ? "avatar-large" : ""}`}
      aria-hidden="true"
    >
      {shown ? <img src={shown.url} alt="" onError={() => setFailed(shown.url)} /> : name.slice(0, 1)}
    </span>
  );
}
export function Modal({
  title,
  onClose,
  children,
  wide = false,
  side = false,
  className = "",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  side?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`${styles.root} modal ${wide ? "modal-wide" : ""} ${side ? "modal-side" : ""} ${className}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-heading">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="닫기" onClick={onClose}>
          <X size={22} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className={`empty-state ${styles.root}`}>
      <span className="empty-symbol">
        <Compass size={34} strokeWidth={1.4} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
/**
 * A load that failed, announced as an alert, with 다시 시도. With a `title` it
 * fills its area like EmptyState; without one it is a line (a message and a
 * text button) inside whatever `className` lays out.
 */
export function LoadError({ title, message, onRetry, retrying = false, className, button }: {
  title?: string;
  message: string;
  onRetry?: () => void;
  /** Keeps 다시 시도 disabled while the retry runs. */
  retrying?: boolean;
  className?: string;
  /** The retry button's look: a text link (lines) or a button (areas) by default. */
  button?: "text" | "secondary";
}) {
  const look = button === "secondary" ? "button secondary" : button === "text" || !title ? "text-link" : "button";
  const retry = onRetry && (
    <button type="button" className={look} disabled={retrying} onClick={onRetry}>
      다시 시도
    </button>
  );
  if (title)
    return (
      <div role="alert" className={className}>
        <EmptyState title={title} description={message} action={retry} />
      </div>
    );
  return (
    <div role="alert" className={className}>
      <p>{message}</p>
      {retry}
    </div>
  );
}
export function Loading({
  text = "장소를 불러오고 있어요",
}: {
  text?: string;
}) {
  return (
    <div className={`loading ${styles.root}`} role="status">
      <span className="spinner" />
      {text}
    </div>
  );
}

/** Loads the next page of a cursor list (TanStack infinite query). */
export function MoreButton({ query, className = "button secondary" }: {
  query: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };
  className?: string;
}) {
  if (!query.hasNextPage) return null;
  return (
    <button type="button" className={className} disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
      {query.isFetchingNextPage ? "불러오는 중…" : "더 보기"}
    </button>
  );
}
