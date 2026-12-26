# 개발 안내

plasurf-web의 기술 구성, 실행 방법, 개발용 도구와 문서 목록이다. 서비스 소개는 [저장소 README](../README.md)에 있다.

## 기술 구성

| 영역 | 사용 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router), React 19, TypeScript |
| 서버 상태 | TanStack Query |
| 클라이언트 상태 | Zustand |
| 폼과 검증 | React Hook Form, Zod |
| API 연결 | 회원 API 명세를 보고 직접 정의한 계약 타입(`lib/api/contract.ts`)과 그 타입의 작은 요청 클라이언트 |
| 지도 | 카카오맵 JavaScript SDK |
| 테스트 | Node 테스트 러너(`tsx`), Playwright |

제품 정책과 API 계약의 원본은 `plasurf-docs`에 있다. 제품 정책은 `policies/product-policy.md`, 제품 시나리오는 `product/scenarios/`, 회원 API 명세는 `design/api/openapi/member.yaml`이다. 운영 API가 아직 없어서 모든 요청은 브라우저 안의 가짜 서버가 모의 저장소로 처리하며, 외부 서버나 데이터베이스 없이 실행된다([결정 0009](decisions/0009-member-api-and-fake-server.md)). 관리자 콘솔은 포함하지 않는다.

## 실행

Node.js 22.12 이상과 pnpm 10.33.0을 사용한다(`packageManager`로 고정).

```sh
cd projects/plasurf-web
pnpm install --frozen-lockfile
pnpm dev
```

<http://127.0.0.1:3000>에서 확인한다.

지도는 카카오맵 JavaScript SDK를 쓴다. [.env.example](../.env.example)을 참고해 `.env.local`에 `NEXT_PUBLIC_KAKAO_MAP_APP_KEY`를 넣고, 카카오 개발자 콘솔에서 해당 키의 SDK 도메인에 `http://localhost:3000`과 `http://127.0.0.1:3000`을 등록한다. 키는 Git에 넣지 않는다. 키가 없으면 지도 자리에 다시 시도 화면이 나온다. [카카오 지도 가이드](https://apis.map.kakao.com/web/guide/)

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

개발 서버에서는 화면 오른쪽 아래 **Mock** 버튼으로 상황을 바꿔 볼 수 있다. 데모 계정·새 사람으로 로그인, 다른 회원의 팔로우·요청 승인, 노출 제한, 가입 인증 메일함, 장애 주입, 시간 이동, 데이터 초기화를 한곳에서 한다. 가입 인증 코드는 항상 `123456`이다. 자세한 내용은 [Mock 패널](mock-store.md#mock-패널).

화면별 흐름은 `plasurf-docs`의 제품 시나리오(`product/scenarios/`), 데모 데이터는 [모의 저장소](mock-store.md)에 정리했다.

## 문서

| 문서 | 내용 |
|---|---|
| [구조와 상태 관리](architecture.md) | 계층과 폴더, 상태를 두는 곳, 쿼리 키와 갱신, 세션·비회원, 오류, 새 기능 추가 순서 |
| [데이터 계층 계약](data-layer.md) | 영역별 데이터 함수, 규칙과 한도, 오류 코드, 운영 API를 붙이는 방법 |
| [모의 저장소와 데모 데이터](mock-store.md) | 저장소 구조, 브라우저 저장 키, 데모 데이터, Mock 패널, 테스트 훅, 한계 |
| [테스트](testing.md) | 검사 명령, 테스트 종류별 범위, 단위·e2e 작성법 |
| [배포](deployment.md) | 이미지 빌드, 태그 배포와 승인, 롤백, 필요한 secret·환경 설정 |
| [작업 규칙](../CONTRIBUTING.md) | 브랜치·PR·병합, 커밋 형식, 커밋 전 확인, 공개 저장소에서 지킬 것 |
| [개발 규칙](conventions.md) | 코드·스타일 규칙 |
| [결정 기록](decisions/README.md) | 구조와 규칙을 정한 이유 |
| [디자인 문서](design/README.md) | 기초 값, 공용 컴포넌트, CSS 작성 규칙, 화면별 디자인 |

## 검사

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e:install   # 최초 한 번
pnpm test:e2e
```

자세한 내용은 [테스트](testing.md).

## 디자인 버전

현재 디자인은 `main`이다. 흑백 바탕에 파란 강조색을 더한 Plasurf 로고, 사이드바·세로 피드·사진 그리드를 쓴다. 이전 디자인은 커밋으로 남아 있다.

| 커밋 | 디자인 |
|---|---|
| `e1b89d8` | 첫 번째 Plasurf 디자인. 파란색 브랜드 컬러, 발견하기와 장소 카드 중심 |
| `d0d1e50` | 두 번째 비교안. 사이드바, 원형 사진 목록과 세로 피드 |
| `0da2026` | 홈 지도 도입 전의 흑백 Plasurf 디자인 |

이전 디자인을 나란히 보려면 커밋을 별도 worktree로 꺼내 다른 포트에서 실행한다. 모의 데이터는 포트별로 따로 저장된다.

```sh
git worktree add --detach ../plasurf-web-original e1b89d8
pnpm -C ../plasurf-web-original install --frozen-lockfile
pnpm -C ../plasurf-web-original dev --port 3001
```

## README 예시 화면

[README](../README.md)의 화면은 `docs/images/screens/`에 있다. 개발 서버의 데모 데이터를 모바일 크기(390×844, 2배율)로 찍어 세로 1200px JPEG로 줄였고, Mock 버튼은 가렸다. 대부분 첫 데모 계정 상태이고, 비회원 탐색·로그인은 로그아웃한 뒤, 이메일 가입은 Mock 패널의 "새 사람으로 가입 시작" 뒤 화면이다. 화면이 크게 바뀌면 같은 조건으로 다시 찍는다.

사진·글꼴 출처는 [ASSETS.md](../ASSETS.md)를 참고한다.
