# AGENTS.md

Plasurf 회원 웹(Next.js App Router)의 **공개 저장소**다. 운영 회원 API가 아직 없어 모든 요청은 브라우저 안의 가짜 서버가 모의 저장소로 처리한다. 운영 배포 구성은 있지만 GCP 연결 전이다.

브랜치, 커밋, PR, 공개 저장소 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md)를, 코드와 스타일 규칙은 [개발 규칙](docs/conventions.md)을 따른다. 이 문서에는 에이전트에게 더 필요한 것만 적는다.

## 작업별로 읽을 문서

제품 정책과 API 계약의 원본은 비공개 저장소 `plasurf-docs`다. 이 저장소와 같은 폴더에 받아 둔 경우 `../plasurf-docs`에서 읽고, 없으면 확인하지 못했다고 알린다.

| 작업 | 이 저장소 | 원본 (`plasurf-docs`) |
|---|---|---|
| 구조, 상태, 쿼리 키 | [구조와 상태 관리](docs/architecture.md) | |
| 데이터 함수, 오류 코드, API 연결 | [데이터 계층 계약](docs/data-layer.md), [결정 0009](docs/decisions/0009-member-api-and-fake-server.md), [0010](docs/decisions/0010-hand-written-api-contract.md) | `design/api/openapi/member.yaml` |
| 정책 동작과 화면 흐름 | | `policies/product-policy.md`, `product/scenarios/` |
| 모의 데이터, Mock 패널 | [모의 저장소](docs/mock-store.md) | |
| 화면과 CSS | [디자인 문서](docs/design/README.md) | |
| 테스트 | [테스트](docs/testing.md) | |
| 이미지, 배포 | [배포](docs/deployment.md) | `infrastructure/deployment.md`, `infrastructure/operations.md` |

## 검사

바꾼 영역의 검사를 실행하고 작업을 마친다. 명령은 [테스트](docs/testing.md)에 있다.

| 바꾼 것 | 실행할 검사 |
|---|---|
| `src/` | `pnpm build` → `typecheck` → `lint` → `test` |
| 화면 흐름 | 위 검사와 `pnpm test:e2e`, 데스크톱·모바일 너비에서 직접 확인 |
| `Dockerfile`, `next.config.ts` | `docker build`와 컨테이너 실행 |
| `.github/` | YAML 구문, 스크립트 `bash -n`. 워크플로 자체는 PR의 CI로 확인한다 |

동작을 바꾸면 그 동작을 확인하는 테스트도 추가한다. 간헐적 실패는 재시도 설정으로 가리지 않고 원인을 고친다.

## 사용자가 요청할 때만 하는 것

- 커밋, 푸시, PR 생성과 병합, 이슈와 댓글 작성
- 패키지·브라우저·이미지 내려받기

다음은 대상과 영향을 설명하고 승인을 받은 뒤에만 한다.

- 저장소 설정, 브랜치·태그 규칙, 환경 변경
- 강제 푸시와 올린 커밋 다시 쓰기
- `v*` 태그 생성(운영 배포 요청이 된다)

비밀값과 `.env.local`의 내용은 열람하거나 출력하지 않는다. 다른 저장소의 파일은 고치지 않는다. `plasurf-docs`를 바꿔야 하면 이슈나 댓글 초안을 제안한다.

## 자주 틀리는 것

- **화면 타입과 API 타입을 하나로 합친다.** 화면 ⇄ 데이터 계층(`lib/data`) ⇄ API 클라이언트(`lib/api`) ⇄ 백엔드로 나눈다. 가짜 서버(`lib/api/fake`)는 계약 타입(`lib/api/contract.ts`)을 쓰고, 모의 저장소는 자기 저장 타입을 쓴다.
- **계약을 OpenAPI에서 생성한다.** `contract.ts`는 명세를 읽고 직접 쓴다. 맞춰 본 원본 커밋을 머리말에 갱신한다.
- **`next-env.d.ts`나 `AGENTS.md`의 자동 변경을 커밋한다.** 개발 서버가 바꾼 것은 커밋 전에 되돌린다. 아래 Next.js 블록은 `next dev`가 다시 넣으므로 지우지 않는다.
- **타입 검사를 빌드보다 먼저 돌린다.** `next-env.d.ts`가 `.next`의 경로 타입을 가져오므로 빌드가 먼저다.
- **지도 테스트가 건너뛰어진 것을 통과로 본다.** 홈 지도 e2e는 카카오 JavaScript 키가 허용한 주소(`localhost:3000`)에서만 돈다. e2e는 그 포트에서 빌드 결과를 직접 띄우므로, 자기가 띄운 개발 서버를 먼저 끄고 돌린 뒤 다시 켠다. 결과의 `skipped`를 확인한다.
- **Playwright 브라우저를 내려받는다.** 설치된 Chrome이 있으면 `PLAYWRIGHT_CHANNEL=chrome`을 쓴다.
- **목록마다 페이지 처리와 오류 화면을 새로 만든다.** 커서 목록은 `useCursorList`, 불러오기 실패는 `LoadError`를 쓴다.
- **지도 카메라 훅의 호출 순서를 바꾼다.** `map-canvas-camera.ts`의 훅은 순서에 의존한다. 홈 지도 위치 저장은 사용자가 고른 화면만 남긴다(창 폭 변경, 첫 맞춤 제외).
- **운영 이미지를 가짜 서버로 빌드한다.** `NEXT_PUBLIC_*`는 빌드할 때 번들에 들어간다. 운영 이미지는 회원 API 주소를 넣어 만든다.
- **띄운 서버를 이름으로 끈다.** Next 서버는 실행 뒤 프로세스 이름이 `next-server`로 바뀐다. 자기가 띄운 프로세스 번호로 끈다.

## 원본과 다를 때

원본 문서끼리 다르거나 값이 정해지지 않았으면 임의로 정하지 않고 사용자에게 알린다. 먼저 구현해야 하면 가정을 코드 주석과 보고에 남긴다.

## 보고

확인한 것과 확인하지 못한 것을 나눠 적는다. 가짜 서버에서 통과한 흐름을 운영 API에서 확인한 것처럼 쓰지 않는다. 건너뛴 테스트는 건너뛰었다고 적는다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
