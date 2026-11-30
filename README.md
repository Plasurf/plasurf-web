# Plasurf Web

`plasurf-specs/api/openapi.yaml`을 기준으로 화면 흐름을 확인하는 Next.js App Router + TypeScript 프로토타입이다. 회원용 웹만 다루며 관리자 콘솔은 포함하지 않는다. 외부 API나 데이터베이스 없이 실행한다.

## 디자인 버전

- `main`: 첫 번째 Plasurf 디자인. 파란색 브랜드 컬러, 발견하기와 장소 카드 중심 화면. 기준 커밋 `94a1c1d`.
- `design/instagram`: 두 번째 비교안. Instagram 스타일의 사이드바, 원형 사진 목록과 세로 피드.
- `design/plasurf`: 현재 작업안. 이전 Instagram 형식의 사이드바·세로 피드·사진 그리드를 유지하고 Plasurf 로고와 블랙·그레이 색상을 적용한다. 리뷰는 사진과 문구를 중심으로 한 전체 페이지 게시물 작성기에서 남긴다.

현재 디자인의 방향, 화면 배치, 색상·글자·사진 비율과 반응형 수치, 각 아이콘의 실제 기능은 [Plasurf 웹 디자인 가이드](docs/design/plasurf.md)에 정리한다.

### 두 버전 동시에 보기

원본은 별도 Git worktree에서 실행한다. 두 폴더가 같은 Git 이력을 공유하므로 브랜치를 전환하지 않고 각각 수정하고 비교할 수 있다.

`projects/plasurf-web`에서 최초 한 번만 준비한다. `plasurf-web-original`이 이미 있으면 이 단계는 생략한다.

```sh
git worktree add ../plasurf-web-original main
pnpm -C ../plasurf-web-original install --frozen-lockfile
```

터미널 두 개에서 각각 실행한다.

```sh
# 터미널 1: 현재 Plasurf 디자인
pnpm dev --port 3000
```

```sh
# 터미널 2: 기존 Plasurf 디자인
pnpm -C ../plasurf-web-original dev --port 3001
```

| 디자인       | 폴더                   | 접속 주소               |
| ------------ | ---------------------- | ----------------------- |
| 현재 Plasurf | `plasurf-web`          | <http://127.0.0.1:3000> |
| 기존 Plasurf | `plasurf-web-original` | <http://127.0.0.1:3001> |

두 주소를 별도 창으로 열어 나란히 비교한다. mock 데이터는 포트별로 독립적으로 보관된다.

발견 화면과 탐색에서는 사진과 이름으로 장소를 고른다. **리뷰 쓰기**에서 장소를 고르면 `/places/{placeId}/review`의 **새 게시물** 화면으로 이동한다. 사진 선택·드래그 앤드롭과 여러 장 미리보기를 지원하고, 옆에서 문구를 적는다. 사진 없이 글만 쓸 수도 있다. 별점은 작은 별 다섯 개에서 바로 고르고 상단 **공유하기·완료**로 저장한다. 사진·문구·별점은 프로필과 장소별로 임시저장한다. 장소 상세에서는 저장 버튼, 방문 표시, 현재 아이콘, 메모 편집 도구와 공개 범위를 각 위치에서 눌러 관리한다. 내 리뷰는 페이지의 짧은 요약을 누르면 전체가 팝업으로 열린다. 신규 리뷰 쓰기는 내 리뷰가 없을 때 상단 한 곳에서 제공한다.

## 실행

Node.js 20.9 이상과 pnpm 10.33.0을 사용한다. `packageManager`로 pnpm 버전을 고정하며 의존성은 `pnpm-lock.yaml`로 관리한다.

```sh
cd projects/plasurf-web
pnpm install --frozen-lockfile
pnpm dev
```

<http://127.0.0.1:3000>에서 확인한다. 이미 의존성을 설치했다면 `pnpm dev`만 실행하면 된다.

## 화면과 이용 흐름

첫 접속은 예시 장소 4개를 저장한 데모 계정으로 시작한다.

| 화면                  | 경로                               | 연결한 API 계약                                                       |
| --------------------- | ---------------------------------- | --------------------------------------------------------------------- |
| 홈 / 탐색 / 이름 검색 | `/`, `/explore`, `/explore?q=오후` | 로컬 큐레이션, `GET /api/v1/places?query=…`                           |
| 리뷰 작성             | `/places/p1/review`                | `GET /places/{id}`, `PATCH /me/place-records/{id}`                    |
| 장소 상세             | `/places/p1`                       | `GET /places/{id}`, `PATCH /me/place-records/{id}`                    |
| 내 장소 / 기록        | `/saved`, `/saved?view=recorded`   | `GET /me/place-records?view=saved\|recorded`                          |
| 지도                  | `/map`, `/map?q=오후`              | 동일 목록의 좌표 재사용, 지인 장소는 `POST /map/places/query`         |
| 지인의 발견           | `/feed`                            | `GET /feed`, 장소별 `following-records`, `saved-by-following`         |
| 내 프로필             | `/profile`                         | `GET/PATCH /me/profile`                                               |
| 로그인 결과           | `/login`, `/auth/result`           | `POST /auth/kakao/start`, `GET /auth/session`, `DELETE /auth/session` |
| 가입                  | `/signup`                          | `GET/POST /signup`, 이메일 코드 발급·검증                             |

표의 API 경로에는 공통으로 `/api/v1` 접두사가 붙는다. 추천 장소는 화면 예시용 로컬 큐레이션이며, API 계약에 없는 추천 조회 엔드포인트를 만들지 않았다.

### 첫 구현 범위 체험

1. 화면 하단의 **체험 안내**를 연다.
2. **신규 가입 체험** → **카카오로 가입 시작하기**로 들어간다.
3. 예시 이메일을 입력하고 인증 코드 `123456`으로 확인한다. 실제 메일은 보내지 않는다.
4. 사용자명, 선택 닉네임과 필수 동의 항목을 입력해 가입한다. 가입 후에는 비어 있는 내 장소 목록으로 시작한다.
5. `오후`를 검색해 **오후의 여백** 상세로 들어가 **내 장소에 저장**을 누른다.
6. **내 프로필 → 로그아웃** 후 **카카오로 계속하기**로 같은 계정에 다시 로그인한다.
7. **내 장소**에서 저장한 장소가 한 번만 표시되는지 확인한다. 페이지를 새로고침해도 유지된다.

가입·로그인 외에 메모, 방문 상태, 공개 범위, 저장 아이콘과 대표 기록 작성·수정을 체험할 수 있다. 저장을 해제하면 확인 창을 거치며, 아이콘은 해제되고 메모·방문 상태·대표 기록은 유지된다. 별점은 1~5점, 0.5점 단위다.

## Mock 경계

- `src/lib/api/schema.d.ts`: OpenAPI에서 생성한 DTO. `pnpm api:types`로 동기화한다.
- `src/lib/api/client.ts`: 화면에서 사용하는 API 어댑터. 실제 API 연결 시 같은 오리진 `fetch`를 사용하는 전송 계층으로 교체한다.
- `src/lib/mock/engine.ts`: 명세 경로별 응답, 부분 갱신, 오류와 계정별 상태 처리.
- `src/lib/mock/data.ts`: 가상의 장소, 예시 프로필과 기록.
- 브라우저 `localStorage`의 `plasurf.prototype.v1` 키에 계정·세션·기록을 보관한다. 사진 업로드는 `POST /api/v1/media` 계약을 따르는 브라우저 mock이며 서버로 전송하지 않는다. 선택 사진은 긴 변 1280px 이하 JPEG로 변환해 보관한다. 리뷰 임시 글은 별도 `plasurf.review-draft.v1:*` 키에 프로필·장소별로 저장하고 리뷰 저장 성공 후 삭제한다. 로그아웃은 세션만 종료한다. 저장 공간을 지우면 데이터가 초기화된다.
- **체험 안내 → 데모 데이터 초기화**로 처음 상태로 돌아간다.
- 카카오 인증과 서버 콜백은 mock 안에서 모의 처리한다. 결과 화면은 계약대로 `GET /auth/session`으로 상태를 판단한다. 실제 OAuth, 인증 메일, 세션 쿠키, 서버 권한 검사를 대체하는 구현이 아니다.
- 지도는 성수 지역의 위치 관계를 보여주는 SVG 예시다. 실제 지도 SDK, 실시간 지리정보와 기기 위치 권한은 사용하지 않는다.
- 현재 소수의 예시 데이터를 사용하므로 목록의 `nextCursor`는 `null`이다. 사진은 작성기에서 최대 10장까지 첨부할 수 있다. 팔로우 관계 변경, 신고, 탈퇴 및 관리자 기능은 구현 범위에 포함하지 않는다.
- 가입 동의 본문과 사진·상호는 화면 검토용 예시다. 실제 서비스 가입이나 법적 동의는 처리하지 않는다. 실제 개인정보 대신 예시 데이터를 사용한다.

## 확인

```sh
pnpm typecheck
pnpm test
pnpm build
```

테스트는 중복 저장, 재로그인 후 유지, 저장 해제 시 기록 보존, 부분 갱신, 가입 인증·동의, 검색과 세션 만료, 작성 시 장소 설정 유지, 임시 글의 분리, 사진 첨부·순서·삭제·계정 소유권, 저장 실패 시 원본 보존을 검증한다. 데스크톱 및 모바일 레이아웃을 제공한다.

기존 브랜드 디자인은 `main`에 보관한다. 이 브랜치에서는 Plasurf 로고의 흑백 버전과 사이드바·세로 피드·사진 그리드를 사용한다. 사진·글꼴 출처는 [ASSETS.md](ASSETS.md)를 참고한다.
