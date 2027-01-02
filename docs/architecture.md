# 구조와 상태 관리

plasurf-web의 코드가 어떤 계층으로 나뉘고, 데이터·세션·오류를 어디서 다루는지 정리한다. 제품 정책과 시나리오의 원본은 `plasurf-docs`에 있고, 이 문서는 웹에서 그것을 어떻게 구현하는지만 다룬다.

## 계층

```text
src/app            라우트. 화면 컴포넌트를 배치하고 provider를 둔다.
  ↓
src/features       기능별 화면·훅·쿼리. 데이터는 lib/data 함수로만 읽고 쓴다.
  ↓
src/lib/data       데이터 계층. 정책 용어로 정한 타입과 영역별 클라이언트 함수.
  ↓
src/lib/api        회원 API 클라이언트(OpenAPI 생성 타입)와 응답 변환.
  ↓                NEXT_PUBLIC_API_BASE_URL이 없으면 앱 안의 가짜 서버(lib/api/fake)가 응답
src/lib/mock       모의 저장소(MockEngine). 가짜 서버와, 아직 API로 옮기지 않은 영역이 직접 부름
```

- 화면은 `lib/mock`을 직접 가져오지 않는다. 예외는 개발용 Mock 패널(`src/dev/`)과 인증 코드 화면(가입·프로필 삭제·탈퇴)의 체험용 코드 안내(`features/auth/components/demo-code-note.tsx`가 `lib/mock/demo-code.ts`를 읽음), 테스트뿐이다. 체험용 안내는 가짜 서버를 쓸 때(`usesFakeServer`)만 보인다. 회원 API에 연결하면 실제 메일이 가므로 코드를 알려 주지 않는다(#107). 비밀번호 찾기의 "Mock 패널 메일함" 안내도 같다.
- 데이터 계층 함수의 목록과 규칙은 [데이터 계층 계약](data-layer.md), 모의 저장소는 [모의 저장소와 데모 데이터](mock-store.md)를 본다.
- 영역별로 클라이언트 구현을 회원 API 호출로 옮기는 중이다. 화면 코드는 그대로 두고, API와 의미가 다른 함수만 API에 맞춘다. 배경은 [결정 0001](decisions/0001-data-layer.md), [결정 0009](decisions/0009-member-api-and-fake-server.md).

## 폴더

```text
src/app/                 라우트와 provider (providers.tsx)
src/features/
  auth/                  로그인·가입·세션 동기화, 비회원 공개 경로
  explore/               탐색 큐레이션, 이름 검색, 검색 결과 지도
  feed/                  홈 피드, 팔로우·장소 추천
  home/                  홈 지도, 장소 피드
  location/              현재 위치 요청, 위치정보 이용 동의와 철회
  notifications/         알림 패널과 읽음 처리
  places/                장소 상세, 저장·메모·방문·공개 범위, 공용 지도
  posts/                 게시글 작성과 장소별 게시글
  profiles/              내 프로필, 다른 회원 프로필, 프로필 편집
  relationships/         팔로우·요청·친한 친구·차단·신고
  reviews/               대표 리뷰 작성기, 임시저장, 리뷰 보기
src/shared/
  layout/                앱 셸(사이드바·상단 도구·모바일 내비게이션), 비회원 셸
  query/                 QueryClient, 쿼리 키와 갱신 묶음
  styles/                디자인 토큰 (docs/design/foundations.md)
  ui/                    공용 컴포넌트(모달·탭·아바타 등), UI store, 형식 함수
src/dev/                 개발용 Mock 패널 (docs/mock-store.md#mock-패널)
src/lib/
  data/                  데이터 계층
  api/                   회원 API 계약(contract.ts)과 클라이언트, 회원 이미지 내려받기
  api/fake/              앱 안의 가짜 서버: OpenAPI 경로별 처리 함수
  mock/                  모의 저장소, fixture, 사진 변환
  kakao-maps.ts          카카오 지도 SDK 로더
```

기능 폴더 안은 대체로 `components/`(화면), `queries.ts`(TanStack Query 훅), `use-*.ts`(화면 상태 훅), 그 밖의 순수 함수 모듈로 나눈다. 다른 기능의 컴포넌트를 가져다 써도 되지만, 데이터 접근은 각자 `lib/data`를 통한다.

## 상태를 두는 곳

| 상태 | 도구 | 위치 |
|---|---|---|
| 서버(지금은 모의 저장소) 데이터 | TanStack Query | 각 기능의 `queries.ts` |
| 화면 사이를 오가는 UI 상태(검색·알림·더 보기 패널, 작성 메뉴, 토스트) | Zustand | `shared/ui/store.ts` |
| 링크로 복원할 상태(검색어, 필터, 사진/지도 보기, 탭) | URL | 각 화면 |
| 입력 폼(가입, 프로필 편집) | React Hook Form + Zod | `features/auth/forms.ts`, `features/profiles/forms.ts` |
| 작성 중인 리뷰 | 컴포넌트 상태 + `localStorage` 임시저장 | `features/reviews/` |

- Zustand에는 데이터 계층에서 온 값이나 작성 중인 글·사진을 넣지 않는다. provider마다 새 store를 만들고 영구 저장하지 않는다.
- 폼 검증은 데이터 계층과 같은 규칙 함수(`lib/data/text.ts`, `lib/data/username.ts`, 각 클라이언트의 한도 상수)를 쓴다.

## 쿼리 키와 갱신

모든 쿼리 키는 [shared/query/keys.ts](../src/shared/query/keys.ts)의 `keys`로 만든다. 문자열로 키를 직접 만들지 않는다. 배경은 [결정 0004](decisions/0004-query-keys.md).

- 회원 데이터는 `["account", accountId, scope, ...]` 아래에 둔다. 로그아웃하거나 계정이 바뀌면 계정 단위로 통째로 지운다(`isAccountQuery`, `isOtherAccountQuery`).
- 누구에게나 같은 공용 데이터(장소 소개)는 계정 밖 키를 쓴다.
- 데이터를 바꾼 뒤 다시 불러올 범위는 `AFFECTED_BY`에 모아 둔다.

| 변경 | 다시 불러오는 범위 | 호출하는 곳 |
|---|---|---|
| 내 장소 기록(저장·메모·방문·공개 범위·대표 리뷰) | `AFFECTED_BY.myRecord` + 해당 장소 상세 | `features/places/cache.ts` |
| 팔로우·요청·친한 친구·차단 | `AFFECTED_BY.relationship` | `refreshRelationships` |
| 신고 화면에서 내용이 바뀐 것을 발견 | `AFFECTED_BY.reportableContent` | `useRefreshReportableContent` |

새 쿼리를 만들 때는 `keys`에 함수를 추가하고, 그 데이터가 어떤 변경에 영향을 받는지 `AFFECTED_BY`에 함께 반영한다.

## 세션과 계정 전환

- 앱은 먼저 모의 저장소를 연 뒤(`providers.tsx`의 준비 화면) 화면을 그린다. 저장소가 `localStorage`에 있으므로 서버 렌더링은 하지 않는다.
- `useSession`이 세션을 읽고, `useAccountId`가 쿼리 키에 들어갈 계정 ID를 준다.
- 회원 API의 Access 토큰은 메모리에만 둔다(`lib/api/session.ts`). 세션을 읽을 때, 토큰이 곧 끝날 때, API가 `ACCESS_TOKEN_EXPIRED`라고 할 때 갱신 쿠키로 새로 받고 요청을 한 번 다시 보낸다. 갱신은 탭 사이에서도 한 번에 하나만 한다(`navigator.locks`). 토큰이 없는 요청은 비회원 요청이다.
- 탭마다 다른 프로필을 쓸 수 있다. 탭이 고른 프로필은 `sessionStorage`에 두고 토큰을 갱신할 때 보낸다. 쿼리 키의 범위(`useAccountId`)는 계정이 아니라 "계정/프로필"이라, 프로필을 바꾸면 다른 프로필의 캐시를 쓰지 않는다(`sessionScope`).
- 다른 탭에서 이 탭의 프로필을 삭제하면 API가 `409 PROFILE_UNAVAILABLE`로 답한다(공용 경로도 같다). 웹은 `profileId` 없이 갱신해 기본 프로필 토큰을 받고 `plasurf:profile-fallback`을 알린다. 앱은 안내를 띄우고 세션을 다시 읽어 기본 프로필 범위로 데이터를 새로 불러온다. 실패한 쓰기는 다시 보내지 않으며, 열린 입력 화면은 그대로 둬 사용자가 새 프로필을 확인하고 다시 제출한다. 로그인 시도 제한(`429`)은 `Retry-After` 초를 `DataError.retryAfterSeconds`로 넘긴다.
- 가짜 서버는 모의 저장소의 세션을 쿠키로 보고, 요청마다 토큰의 프로필로 처리한다(`asProfile`). 모의 저장소는 추가 프로필을 같은 계정에 속한 항목(`ownerId`)으로 두고, 로그인 수단·탈퇴·기본 프로필은 계정의 첫 항목에 둔다.
- 가짜 서버는 모의 저장소의 세션을 쿠키로 본다. Mock 패널에서 계정을 바꾸거나 로그아웃하면 들고 있던 토큰이 만료로 거절되고, 다음 요청에서 새 세션(또는 비회원)으로 이어진다.
- `SessionLifecycle`은 계정이 바뀌면 다른 계정의 캐시를 지운다. 데이터 계층이 `unauthenticated` 오류를 내면 `plasurf:session-expired` 이벤트가 나고, 세션을 다시 읽어 개인 데이터를 비운다.
- 늦게 도착한 이전 계정의 응답은 `isCurrentAccount`로 걸러 현재 계정 캐시에 쓰지 않는다.

## 비회원과 로그인 이동

- 비회원이 열 수 있는 경로는 `isPublicPath`(탐색, 장소 상세)뿐이다. 이 경로는 `GuestShell`로 그리고, 나머지 회원 화면은 로그인 화면으로 보낸다.
- 비회원이 저장·리뷰 같은 회원 동작을 고르면 `LoginPrompt`가 로그인을 안내하고, 로그인 후 `return-path.ts`가 보던 화면으로 돌려보낸다.
- 장소 함수는 비회원도 부를 수 있고, 회원 기록(저장 수, 저장 여부, 지인 저장)은 비워서 돌려준다.

## 오류

데이터 계층의 실패는 모두 `DataError(code, message, kind)`다. 화면은 HTTP 상태가 아니라 `kind`로 분기한다.

| kind | 뜻 | 화면 처리 예 |
|---|---|---|
| `invalid` | 입력이 규칙에 맞지 않음 | 폼 아래에 메시지 |
| `unauthenticated` | 로그인 필요·세션 만료 | 세션 재확인 후 로그인 화면 |
| `forbidden` | 볼 권한 없음(비공개·차단·숨긴 목록) | "비공개 프로필이에요" 등 상태 화면 |
| `notFound` | 대상 없음 | "찾을 수 없어요"와 둘러보기 링크 |
| `conflict` | 상태가 이미 바뀜(처리된 요청, 바뀐 신고 대상, 사용 중인 이름) | 메시지 후 최신 상태로 다시 읽기 |
| `unavailable` | 일시적 실패(저장 공간, 변환 실패) | 다시 시도 버튼 |

- 쿼리는 `unavailable`일 때만 한 번 다시 시도한다(`shared/query/client.ts`). 변경 요청은 자동으로 다시 시도하지 않는다.
- 목록 하나가 실패해도 앱 전체를 가리지 않고 해당 영역에만 오류와 다시 시도를 보여준다.
- `code`는 관련 정책 규칙을 가리키는 이름이다. 목록은 [데이터 계층 계약](data-layer.md#오류-코드)에 있다.

## 정책 판단을 두는 곳

공개 범위, NEW·OPEN·HOT, 차단·노출 제한, 입력 한도처럼 정책이 정한 판단은 데이터 계층 쪽(지금은 모의 저장소, 나중에는 서버)이 한다. 화면은 받은 결과를 보여주고, 입력 중 안내를 위해 같은 규칙 함수를 쓸 뿐이다. 배경은 [결정 0003](decisions/0003-policy-in-data-layer.md).

## 새 기능을 추가하는 순서

1. `plasurf-docs`의 정책·시나리오에서 동작을 확인한다.
2. `lib/data/types.ts`에 정책 용어로 타입을 추가하고, 해당 영역 클라이언트(`lib/data/<영역>.ts`)에 함수를 선언한다.
3. `lib/mock/store/<영역>.ts`에 저장소 메서드를 구현하고 단위 테스트를 쓴다.
4. 회원 API로 옮긴 영역이면 `lib/api/fake/<영역>.ts`에 그 경로의 처리 함수를 추가하고, 클라이언트는 `api`로 요청해 응답을 도메인 타입으로 바꾼다. 명세가 바뀌면 `lib/api/contract.ts`를 고친다([데이터 계층](data-layer.md#api-계약)).
5. `shared/query/keys.ts`에 키를, 필요하면 `AFFECTED_BY`에 갱신 범위를 추가한다.
6. 기능 폴더에 쿼리 훅과 화면을 만든다. 스타일은 [CSS 작성 규칙](design/css.md)을 따른다.
7. 사용자 흐름은 e2e 테스트로 확인한다. [테스트](testing.md)
8. 정책과의 차이가 생기거나 해소되면 `plasurf-docs`의 정책 검토 문서와 시나리오를 갱신한다.
