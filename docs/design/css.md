# CSS 작성 규칙

스타일 코드를 어디에 어떻게 쓰는지 정한다. 값은 [기초 값](foundations.md), 공용 요소는 [공용 컴포넌트](components.md)를 따른다. 배경은 [결정 0006](../decisions/0006-css-modules.md).

## 파일 위치

| 파일 | 담는 것 |
|---|---|
| `src/shared/styles/tokens.css` | 디자인 토큰만 |
| `src/app/globals.css` | 기본 요소(`body`, `a`, 포커스), 공용 클래스(`.button`, `.icon-button`, `.form-field` 등), 아직 옮기지 않은 화면 스타일 |
| 컴포넌트 옆 `*.module.css` | 그 컴포넌트의 스타일 |

- 새 스타일은 CSS 모듈에 쓴다. `globals.css`에 새 화면 규칙을 더하지 않는다.
- 화면을 고칠 때 그 화면의 전역 클래스를 모듈로 옮긴다. 옮긴 뒤 전역 규칙은 지운다.
- 공용 클래스를 바꿀 때는 [공용 컴포넌트](components.md) 문서도 함께 고친다.

## 모듈 쓰는 법

```tsx
import styles from "./place-memo-note.module.css";

<section className={styles.root}>
  <p className={styles.text}>{text}</p>
</section>
```

- 클래스 이름은 camelCase(`styles.photoArrow`).
- 상태는 클래스를 더하거나(`styles.unread`) `data-`·`aria-` 속성으로 고른다(`[aria-selected="true"]`, `[data-badge]`).
- 동적으로 고를 때만 `styles[status]`를 쓰고, 고를 수 있는 값을 타입으로 제한한다.

## 전역 클래스와 함께 쓸 때

아직 전역 클래스로 된 화면 안에서 모듈이 스타일을 덧씌울 때는 범위를 모듈 루트로 제한한다.

```css
:global(.place-review-list .reading-review):where(.root, .root *) {
  padding: 16px;
}
```

- `:where(.root, .root *)`는 선택자 우선순위를 올리지 않으면서 이 모듈이 그린 영역 안으로만 적용 범위를 줄인다. 그래서 전역 규칙과 우선순위 싸움을 하지 않는다.
- 새로 만드는 화면은 이 방식이 필요 없게 처음부터 모듈 클래스를 쓴다.
- 전역 클래스 이름에는 영역 접두사를 붙인다: `shell-`, `feed-card-`, `profile-`, `place-`, `explore-`, `review-`, `notification-`.

## 값

- 색은 토큰만 쓴다. 역할 토큰(`--ink`, `--muted`, `--line`, `--surface`, `--accent` 등)을 먼저 고르고, 맞는 역할이 없을 때 회색 단계(`--gray-*`)를 쓴다. 투명도가 있는 검정·흰색 덮개는 예외.
- 모서리는 `--radius-*` 또는 원형 `50%`.
- 글자 크기는 [기초 값의 단계](foundations.md#글자)에 있는 `rem` 값만 쓴다.
- 간격은 4px 단위.
- 화면 너비 기준은 1300·1150·900·767(768)·600px 다섯 가지만 쓴다.
- `!important`는 쓰지 않는다. 남아 있는 것은 해당 화면을 옮길 때 지운다.

## 접근성

- `:focus-visible` 테두리를 지우거나 덮지 않는다.
- 움직이는 효과(확대, 미끄러짐)는 `@media (prefers-reduced-motion: reduce)`에서 끈다.
- 글자와 바탕의 대비 4.5:1 이상. 사진 위 글자는 그라데이션으로 대비를 확보한다.
- 숨김 글자(스크린 리더용)는 `.visually-hidden`을 쓴다.

## 바꾼 뒤 확인

- 데스크톱과 모바일, 그리고 너비 기준 앞뒤(예: 620·870·1100·1270px)에서 화면을 본다.
- 공용 클래스나 토큰을 바꿨으면 주요 화면 전체를 다시 본다. 같은 값을 토큰으로만 바꾼 경우는 바꾸기 전후 스크린샷이 같아야 한다.
