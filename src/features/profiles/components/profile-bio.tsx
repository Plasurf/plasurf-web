"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./profile-layout.module.css";

export function ProfileBio({ text }: { text: string }) {
  const id = useId();
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = paragraph.current;
    if (!element) return;

    const measure = () => {
      const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight);
      setOverflows(element.scrollHeight > 2 * lineHeight + 1);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div className={styles.bio}>
      <p id={id} ref={paragraph} className={styles.bioText} data-expanded={expanded}>
        {text}
      </p>
      {overflows && (
        <button
          type="button"
          className={styles.bioToggle}
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded((previous) => !previous)}
        >
          {expanded ? "접기" : "더 보기"}
        </button>
      )}
    </div>
  );
}
