"use client";
import { useState, useRef, useEffect } from "react";
import { LockKeyhole, PenLine } from "lucide-react";
export function PlaceMemoNote({ text, onEdit }: { text: string; onEdit: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    setExpanded(false);
  }, [text]);
  useEffect(() => {
    const node = textRef.current;
    if (!node) return;
    const measure = () => {
      if (!expanded) setOverflow(node.scrollHeight > node.clientHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, expanded]);
  return (
    <section
      className={`place-memo-inline ${expanded ? "is-expanded" : ""}`}
      aria-label="나만의 메모"
    >
      <LockKeyhole size={13} />
      <div>
        <p ref={textRef} id="place-memo-content">
          {text}
        </p>
        {(overflow || expanded) && (
          <button
            type="button"
            className="place-memo-expand"
            aria-expanded={expanded}
            aria-controls="place-memo-content"
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "접기" : "더 보기"}
          </button>
        )}
      </div>
      <button
        type="button"
        className="place-memo-edit"
        aria-label="메모 편집"
        aria-haspopup="dialog"
        title="메모 편집"
        onClick={onEdit}
      >
        <PenLine size={15} />
      </button>
    </section>
  );
}
