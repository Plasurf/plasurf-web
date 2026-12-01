"use client";

import { useRef, useState } from "react";
import { Star, X } from "lucide-react";

const choices = Array.from({ length: 9 }, (_, i) => 1 + i * 0.5);
export function StarRating({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const displayed = hover ?? value ?? 0;
  return (
    <div className="rating-input">
      <div
        className="rating-stars"
        role="radiogroup"
        aria-label="별점, 1점부터 5점까지 0.5점 단위"
        onMouseLeave={() => setHover(null)}
      >
        {Array.from({ length: 5 }, (_, i) => {
          const star = i + 1;
          const values = star === 1 ? [1] : [star - 0.5, star];
          return (
            <div className="rating-star" key={star}>
              <Star size={28} strokeWidth={1.4} className="rating-outline" />
              <span
                className="rating-fill"
                style={{
                  width: `${Math.min(1, Math.max(0, displayed - i)) * 28}px`,
                }}
              >
                <Star size={28} fill="currentColor" strokeWidth={1.4} />
              </span>
              {values.map((score, j) => (
                <button
                  type="button"
                  key={score}
                  ref={(el) => {
                    refs.current[choices.indexOf(score)] = el;
                  }}
                  role="radio"
                  aria-checked={value === score}
                  aria-label={`${score}점`}
                  tabIndex={
                    value === score || (value === null && score === 1) ? 0 : -1
                  }
                  className={
                    values.length === 1
                      ? "rating-hit full"
                      : `rating-hit ${j === 0 ? "left" : "right"}`
                  }
                  onMouseEnter={() => setHover(score)}
                  onClick={() => {
                    setHover(null);
                    onChange(value === score ? null : score);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Delete" || e.key === "Backspace") {
                      e.preventDefault();
                      setHover(null);
                      onChange(null);
                      refs.current[0]?.focus();
                      return;
                    }
                    const index = choices.indexOf(score);
                    let next = index;
                    if (e.key === "ArrowRight" || e.key === "ArrowUp")
                      next = Math.min(choices.length - 1, index + 1);
                    else if (e.key === "ArrowLeft" || e.key === "ArrowDown")
                      next = Math.max(0, index - 1);
                    else if (e.key === "Home") next = 0;
                    else if (e.key === "End") next = choices.length - 1;
                    else return;
                    e.preventDefault();
                    setHover(null);
                    onChange(choices[next]);
                    refs.current[next]?.focus();
                  }}
                />
              ))}
            </div>
          );
        })}
      </div>
      {value !== null && (
        <button
          className="rating-clear"
          type="button"
          aria-label="별점 지우기"
          onClick={() => {
            setHover(null);
            onChange(null);
            refs.current[0]?.focus();
          }}
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
