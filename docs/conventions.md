# 개발 규칙

## 브랜치와 커밋

- 작업은 `main`에서 브랜치를 만들어 한다. 이름은 `feature/…`, `fix/…`, `refactor/…`, `design/…`, `docs/…`.
- `main`에는 작업이 끝나고 검사를 모두 통과한 브랜치만 fast-forward로 합친다.
- 커밋 메시지는 한국어로 `type(scope): 요약` 형식을 쓴다. 배경은 [결정 0007](decisions/0007-commit-history.md).

```text
feat(map): 검색 결과를 탐색 화면 안의 지도에서 표시

- 현재 위치 주변 영역에서 시작하고 그 영역의 결과만 표시
- 전체 지역에서 찾기는 전국 범위로 표시
```

| type | 쓰는 경우 |
|---|---|
| `feat` | 사용자가 쓸 수 있는 기능 추가·변경 |
| `fix` | 잘못된 동작이나 정책과 다른 동작 수정 |
| `refactor` | 동작을 바꾸지 않는 구조 변경 |
| `style` | 화면 모양·CSS만 바꿈 |
| `docs` | 문서 |
| `test` | 테스트만 추가·수정 |
| `chore` | 도구·설정·의존성 |

scope는 바뀐 영역이다: `map`, `explore`, `feed`, `home`, `place`, `profile`, `review`, `auth`, `relationships`, `safety`, `notifications`, `data`, `mock`, `query`, `ui`, `shell`, `design`, `mobile`, `lint`, `policy`. 여러 영역이면 생략한다.

- 요약은 결과를 쓴다("~ 추가", "~ 수정", "~로 이전"). 본문은 필요할 때만 짧은 줄이나 `-` 목록으로 쓴다.
- 작은 UI 조정을 여러 번 오간 커밋은 합치기 전에 최종 결과 하나로 묶는다.
- 하나의 커밋에는 하나의 목적만 담는다. 리팩토링과 기능 변경을 섞지 않는다.

## 커밋 전에

1. `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm test:e2e`를 모두 통과한다. [테스트](testing.md)
2. 화면을 바꿨으면 데스크톱과 모바일(약 390px) 너비에서 직접 확인한다.
3. 다음 파일은 커밋하지 않는다.
   - `.env.local`(카카오 지도 키)
   - `next-env.d.ts`의 자동 변경: 개발 서버가 바꾸면 `git checkout -- next-env.d.ts`로 되돌린다.
   - 임시 테스트 설정(`.pw-chrome.config.ts`), 확인용 스크립트
4. 정책 동작을 바꿨으면 `plasurf-docs`의 정책 검토 문서·시나리오·기능 명세도 함께 갱신한다.

## 코드

- 데이터는 `lib/data` 함수로만 읽고 쓴다. 화면에서 `lib/mock`을 가져오지 않는다. [구조](architecture.md)
- 쿼리 키는 `shared/query/keys.ts`의 `keys`로만 만든다.
- 글자 수는 `textLength`, 입력 정리는 `normalizeText`를 쓴다. `length`·`maxLength`로 정책 한도를 검사하지 않는다.
- 한도 숫자(10장, 2,000자 등)는 데이터 계층의 상수(`MAX_…`)를 쓴다.
- 날짜는 `formatDate`/`formatMonthDay`, 클립보드는 `useCopyText`, 탭은 `TabList`를 쓴다.
- 오류는 `isDataError(error, kind)`로 분기한다. 화면에 보여줄 문장은 `DataError.message`를 쓴다.
- 주석은 영어로, 왜 그렇게 하는지를 쓴다. 정책을 따르는 코드에는 정책 절 이름을 적는다(예: `policy: 대표 리뷰`).
- 사용자에게 보이는 문구는 한국어 존댓말 해요체로 쓴다.
- ESLint 경고도 남기지 않는다. 규칙을 끄려면 이유를 설정 파일에 적는다. [결정 0005](decisions/0005-eslint-and-img.md)

## 스타일

- 새 스타일은 해당 컴포넌트 옆의 CSS 모듈(`*.module.css`)에 쓴다. 클래스는 `styles.이름`으로 쓴다.
- 전역 CSS(`app/globals.css`)에는 새 규칙을 더하지 않는다. 이미 있는 전역 클래스는 그 화면을 고칠 때 모듈로 옮긴다. [결정 0006](decisions/0006-css-modules.md)
- 모듈에서 전역 클래스를 꾸밀 때는 `:global(...)`과 `:where(.root, .root *)`로 범위를 제한한다. 새로 만드는 화면에서는 이 방식이 필요 없게 모듈 클래스를 쓴다.
- 전역 클래스 이름은 영역 접두사를 붙인다: `shell-`, `feed-card-`, `profile-`, `place-`, `explore-`, `review-`.
- 색은 `shared/styles/tokens.css`의 변수(`--ink`, `--muted`, `--line`, `--accent` 등)를 쓴다.
- 모션은 `prefers-reduced-motion`을 존중하고, 키보드 포커스가 보이게 둔다.
