# Plasurf Web

장소를 모으고 지인의 취향을 따라 탐색하는 Plasurf의 회원용 웹 프로토타입이다. Next.js App Router와 TypeScript로 만들었고, `plasurf-docs`의 [제품 정책](../plasurf-docs/policies/product-policy.md)과 [제품 시나리오](../plasurf-docs/product/scenarios.md)를 기준으로 동작한다. 운영 API가 정해지기 전이라 모든 데이터는 브라우저 안의 모의 저장소에서 처리하며, 외부 서버나 데이터베이스 없이 실행된다. 관리자 콘솔은 포함하지 않는다.

## 실행

Node.js 22.12 이상과 pnpm 10.33.0을 사용한다(`packageManager`로 고정).

```sh
cd projects/plasurf-web
pnpm install --frozen-lockfile
pnpm dev
```

<http://127.0.0.1:3000>에서 확인한다.

지도는 카카오맵 JavaScript SDK를 쓴다. `.env.example`을 참고해 `.env.local`에 `NEXT_PUBLIC_KAKAO_MAP_APP_KEY`를 넣고, 카카오 개발자 콘솔에서 해당 키의 SDK 도메인에 `http://localhost:3000`과 `http://127.0.0.1:3000`을 등록한다. 키는 Git에 넣지 않는다. 키가 없으면 지도 자리에 다시 시도 화면이 나온다. [카카오 지도 가이드](https://apis.map.kakao.com/web/guide/)

## 둘러보기

첫 접속은 장소 4곳을 저장하고 지인 3명을 팔로우한 데모 계정으로 시작한다. 데이터는 이 브라우저에만 저장된다.

| 화면 | 경로 |
|---|---|
| 홈 피드 / 홈 지도 | `/`, `/?view=map` |
| 장소 탐색, 이름 검색, 검색 결과 지도 | `/explore`, `/explore?q=오후`, `/explore?q=오후&display=map` |
| 장소 상세, 리뷰 작성, 게시글 작성 | `/places/p1`, `/places/p1/review`, `/places/p1/posts/new` |
| 내 프로필 | `/profile` |
| 다른 회원 프로필 | `/profiles/suggested-hana` |
| 로그인, 가입 | `/login`, `/signup` |

가입과 재로그인을 체험하려면:

1. **더 보기 → 화면과 이용 흐름 → 신규 가입 체험**을 누른다.
2. **카카오로 계속하기** 후 아무 이메일을 넣고 인증 코드 `123456`으로 확인한다. 실제 메일은 보내지 않는다.
3. 사용자명과 동의를 입력해 가입하면 빈 장소 목록으로 시작한다.
4. 장소를 저장한 뒤 로그아웃하고 다시 로그인하면 기록이 그대로 있다.

**데모 데이터 초기화**로 언제든 처음 상태로 돌아간다. 화면별 흐름은 [제품 시나리오](../plasurf-docs/product/scenarios.md), 데모 데이터는 [모의 저장소](docs/mock-store.md)에 정리했다.

## 문서

| 문서 | 내용 |
|---|---|
| [구조와 상태 관리](docs/architecture.md) | 계층과 폴더, 상태를 두는 곳, 쿼리 키와 갱신, 세션·비회원, 오류, 새 기능 추가 순서 |
| [데이터 계층 계약](docs/data-layer.md) | 영역별 데이터 함수, 규칙과 한도, 오류 코드, 운영 API를 붙이는 방법 |
| [모의 저장소와 데모 데이터](docs/mock-store.md) | 저장소 구조, 브라우저 저장 키, 데모 데이터, 체험 도구, 테스트 훅, 한계 |
| [테스트](docs/testing.md) | 검사 명령, 테스트 종류별 범위, 단위·e2e 작성법 |
| [개발 규칙](docs/conventions.md) | 브랜치·커밋 형식, 커밋 전 확인, 코드·스타일 규칙 |
| [결정 기록](docs/decisions/README.md) | 구조와 규칙을 정한 이유 |
| [디자인 문서](docs/design/README.md) | 기초 값, 공용 컴포넌트, CSS 작성 규칙, 화면별 디자인 |
| [이전 비교안](docs/design/instagram-style.md) | Instagram 스타일 비교안 기록(보관) |

## 검사

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e:install   # 최초 한 번
pnpm test:e2e
```

자세한 내용은 [테스트](docs/testing.md).

## 디자인 버전

현재 디자인은 `main`이다. 흑백 바탕에 파란 강조색을 더한 Plasurf 로고, 사이드바·세로 피드·사진 그리드를 쓴다. 이전 디자인은 커밋으로 남아 있다.

| 커밋 | 디자인 |
|---|---|
| `e1b89d8` | 첫 번째 Plasurf 디자인. 파란색 브랜드 컬러, 발견하기와 장소 카드 중심 |
| `d0d1e50` | 두 번째 비교안. Instagram 스타일의 사이드바, 원형 사진 목록과 세로 피드 |
| `0da2026` | 홈 지도 도입 전의 흑백 Plasurf 디자인 |

이전 디자인을 나란히 보려면 커밋을 별도 worktree로 꺼내 다른 포트에서 실행한다. 모의 데이터는 포트별로 따로 저장된다.

```sh
git worktree add --detach ../plasurf-web-original e1b89d8
pnpm -C ../plasurf-web-original install --frozen-lockfile
pnpm -C ../plasurf-web-original dev --port 3001
```

사진·글꼴 출처는 [ASSETS.md](ASSETS.md)를 참고한다.
