"use client";

import { useRef, useState } from "react";
import { Star } from "lucide-react";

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
  const caption =
    displayed >= 4.5
      ? "정말 좋았어요"
      : displayed >= 3.5
        ? "좋았어요"
        : displayed >= 2.5
          ? "괜찮았어요"
          : displayed >= 1.5
            ? "조금 아쉬웠어요"
            : displayed
              ? "아쉬웠어요"
              : "별을 눌러 점수를 선택해 주세요";
  return (
    <div className="review-rating">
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
              <Star size={44} strokeWidth={1.25} className="rating-outline" />
              <span
                className="rating-fill"
                style={{
                  width: `${Math.min(1, Math.max(0, displayed - i)) * 100}%`,
                }}
              >
                <Star size={44} fill="currentColor" strokeWidth={1.25} />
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
                  onClick={() => onChange(score)}
                  onKeyDown={(e) => {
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
      <div className="rating-caption">
        <span>
          {displayed ? (
            <>
              <strong>{displayed.toFixed(1)}</strong>
              <em>/ 5</em>
            </>
          ) : (
            <strong>별점 선택</strong>
          )}
        </span>
        <p>{caption}</p>
        {value !== null && (
          <button
            type="button"
            onClick={() => {
              setHover(null);
              onChange(null);
            }}
          >
            별점 지우기
          </button>
        )}
      </div>
      <small className="rating-help">
        별의 왼쪽과 오른쪽으로 반 점씩 선택할 수 있어요. 별점 없이 글만 남겨도
        괜찮아요.
      </small>
    </div>
  );
}
