# 모의 저장소와 데모 데이터

실제 서버가 붙기 전까지 데이터 계층의 모든 함수는 브라우저 안의 모의 저장소(`MockEngine`)가 처리한다. 회원 API로 옮긴 영역은 앱 안의 가짜 서버(`lib/api/fake`)를 거쳐, 아직 옮기지 않은 영역은 직접 저장소를 부른다. 서버·실제 메일·실제 OAuth는 없다. 배경은 [결정 0009](decisions/0009-member-api-and-fake-server.md).

## 구조

```text
src/lib/mock/
  engine.ts          MockEngine: 아래 영역 클래스와 dev를 이은 최종 저장소
  demo-code.ts       가입 인증 코드(항상 같은 값)
  instance.ts        브라우저용 단일 인스턴스, 테스트용 setMockEngine
  store/
    model.ts         저장하는 것의 형태(장소·기록·리뷰·게시글·프로필·세션)와 API 응답 만들기
    database.ts      저장 전체(Database, Account, 팔로우 요청, 신고 등)와 초기 데이터
    core.ts          상태·저장·세션, 영역이 함께 쓰는 판정(열람 권한, 차단, 프로필 조회 등)
    accounts.ts      ┐
    profiles.ts      │
    feed.ts          │ 회원 API의 영역별 동작, 답은 계약 타입
    records.ts       │ (core → accounts → … → media 순서로 상속)
    places.ts        │
    notifications.ts │
    relationships.ts │
    safety.ts        │
    media.ts         ┘
    dev.ts           Mock 패널의 시나리오(계정 전환, 다른 회원의 행동, 장애, 시간 이동)
  catalog.ts         예시 장소·카테고리·소개
  data.ts            데모 계정, 지인, 데모 기록, 피드 예시
  connections.ts     팔로워·팔로잉 페이지를 위한 배경 회원
  suggestions.ts     팔로우 추천 계정과 그 기록
  posts.ts           예시 게시글
  highlights.ts      NEW·OPEN·HOT 계산과 예시
  convert.ts         사진 형식 판별과 표시용 변환
src/lib/data/run.ts  runData, dataClient: 모든 데이터 함수의 장애 주입·오류 처리
src/lib/data/mock.ts runMock, mockClient: 아직 API로 옮기지 않은 클라이언트와 저장소 연결
src/lib/api/fake/    가짜 회원 API: OpenAPI 경로별 처리 함수가 요청을 읽어 저장소를 부르고 그 답을 그대로 돌려줌
src/dev/mock-panel.tsx  Mock 패널 화면
```

- `runMock`은 호출마다 지연(기본 80ms, Mock 패널에서 조절)을 두고, Mock 패널이 정한 장애를 적용하고, 결과를 복사해 돌려주며, 예외를 `DataError`로 바꾼다. `unauthenticated`면 `plasurf:session-expired` 이벤트를 보낸다.
- 저장소의 시각은 `now()` 하나로 읽는다. Mock 패널의 시간 이동이 이 시계를 앞당긴다.
- 여러 영역이 쓰는 판정은 `core.ts`에 둔다. 한 영역에서만 쓰는 메서드는 그 영역 파일에 둔다.
- 새 영역을 추가할 때는 `store/<영역>.ts` 클래스를 만들어 상속 순서에 끼우고 `engine.ts`가 마지막 클래스를 잇게 한다.

## 저장 형태와 응답

저장소는 서버를 대신하므로 회원 API의 말로 저장하고 답한다. 화면 타입(`lib/data/types.ts`)은 쓰지 않는다. `lib/data`에서는 타입이 아닌 것(`DataError`, `MAX_*` 같은 상수, 글자 수·사용자명·비밀번호 검사)만 가져다 쓴다.

- **저장 형태**: `store/model.ts`의 `StoredPlace`, `StoredRecord`, `StoredReview`, `SeedReview`, `StoredPost`, `StoredProfile`, `SeedProfile`, `StoredSession`, `StoredMedia`. 필드 이름은 명세를 따른다(`roadAddress`·`lotAddress`, `primaryCategory`, `businessStatus`의 `temporarilyClosed`, `representativeReview`, 리뷰의 `text`·`createdAt`, 팔로우 요청의 `status`, 신고의 `targetType`·`targetId`·`description`).
- **응답**: 가짜 서버 경로와 Mock 패널·테스트가 부르는 메서드는 `lib/api/contract.ts`의 타입(`Api.PlaceSummary`, `Api.PlaceDetail`, `Api.PlaceRecord`, `Api.RepresentativeReview`, `Api.Post`, `Api.FeedItem`, `Api.ProfileView`, `Api.MyProfile`, `Api.Notification`, `Api.MapHighlight`의 `new`/`open`/`hot` 등)으로 답한다. 가짜 서버 경로는 요청의 형식만 검사하고 그 답을 그대로 돌려준다. 목록 전체를 돌려주는 메서드는 경로가 `pageOf`로 페이지를 나눈다.
- **사진**: 저장소는 회원 이미지를 미디어 ID로만 저장한다(리뷰·게시글의 `photoIds`, 프로필의 `photoId`). 올린 이미지의 표시용 data URL은 `db.media[미디어 ID]`에, 시드 이미지(장소 사진, 지인 프로필 사진, 예시 게시글 사진)의 주소는 `seedMediaUrls`에 있다. 응답의 사진은 명세대로 `{ id, accessPath }`이고(`model.ts`의 `accessPaths`), 가짜 서버의 사진 경로가 `mediaUrl(id)`로 찾은 주소로 리디렉션한다. 화면 주소로 바꾸는 일은 `lib/api/media.ts`가 한다.
- 같은 정보를 계약 타입에서 화면 타입으로 바꾸는 일은 `lib/api/convert.ts`만 한다.

## 브라우저 저장

| 키 | 저장소 | 내용 |
|---|---|---|
| `plasurf.prototype.v1` | `localStorage` | 계정·세션·기록·게시글·관계·신고·사진(data URL), Mock 패널 설정(장애·지연·시계·메일함) |
| `plasurf.review-draft.v1:{프로필}:{장소}` | `localStorage` | 리뷰 임시 글 |
| `plasurf.returnTo` | `sessionStorage` | 비회원이 로그인하러 떠난 화면 |

저장된 형태를 읽을 수 없거나 저장 형식 버전(`DATABASE_VERSION`, 지금 2)이 다르면 초기 데이터로 다시 시작한다. 저장 공간이 가득 차면 `STORAGE_UNAVAILABLE`을 내고 마지막으로 저장된 상태로 되돌린다. 되돌리기는 `persist()`가 맡으므로 각 메서드는 바꾸고 `persist()`만 부르면 된다. 불러올 때의 정리 저장은 Mock 패널의 "저장 공간 가득 참"과 관계없이 저장한다.

## 데모 데이터

| 구분 | 내용 |
|---|---|
| 데모 계정 | `slow.surfer`(닉네임 서퍼), 공개 프로필. 장소 4곳 저장, 지인 3명 팔로우 |
| 지인 | `jiyoon.zip`, `min.seoul`, `soom.days`. 피드와 지인 리뷰의 예시 |
| 추천 계정 | `hana.coffee`, `yujin.pages`, `dana.table`, `taeo.walks`(비공개 프로필 예시) |
| 배경 회원 | 160명. 팔로워·팔로잉 목록을 여러 페이지로 보여주기 위한 계정 |
| 팔로우 요청 | `member-61`, `member-74`가 데모 계정에 보낸 요청. 데모 계정을 비공개로 바꾸면 알림에 나오고, 공개로 돌리면 자동 승인 |
| 알림 | 위 요청 두 건과 새 팔로워·요청 승인 예시 두 건 |
| 장소 | `p1`~`p14`(성수 일대의 가상 장소). `p8` 테이블 포 투는 폐업, `p12` 뚝섬 피크닉 마당은 휴업(`temporarilyClosed`), `p14`는 술집 예시. 주소 경계 사례는 `p15` 지번주소만·방문 안내, `p16` 주소 없이 시·군·구만, `p17` 주소와 행정구역 모두 없음(**주소 정보 없음**), `p18` 도로명·지번주소 모두와 두 줄 방문 안내. 주소는 시·도를 줄이지 않은 전체 표기다(목록의 시·도 생략 확인용). `p19`~`p23`은 생활편의, 스포츠, 여행·숙박, 의료·건강, 교육 카테고리 예시(각 한 곳). `p1`·`p3`·`p11`은 사진 여러 장 |
| 카테고리 | 정책의 초기 카테고리 11개와 기본 아이콘(`restaurant`·`cafe`·`bar`·`shopping`·`services`·`culture`·`sports`·`travel`·`health`·`education`·`other`). 서점은 쇼핑, 공원은 문화·여가(`p16`은 기타) |
| OPEN·HOT | OPEN `p9`·`p10`·`p13`·`p15`(개업일은 저장소 시계 기준 며칠 전), HOT `p2`·`p5`·`p11`·`p12`. 비회원에게는 OPEN만 |
| 시드 시각 | 리뷰·게시글·알림·팔로우 요청 시각은 2026-12-03 기준으로 적고, 앱을 연 날까지 지난 날수만큼 옮긴다(`src/lib/mock/seed-time.ts`). 시각의 간격과 시간대는 그대로라 NEW(최근 7일)에 늘 지인 리뷰가 몇 건 있다 |
| 목록 커서 | 마지막으로 준 항목 바로 뒤부터 다음 페이지를 준다(`store/paging.ts`). 그 항목이 그사이 지워졌으면 예전 위치에서 잇는다. 가짜 서버 입구(`fake/cursors.ts`)가 커서를 경로·조회 조건(`cursor`·`limit` 제외)·요청자에 묶어 부호화하고, 다른 요청에서 쓰면 `400 INVALID_CURSOR`다 |
| 인증 코드 | 항상 `123456` |
| 동의 문서 | 가입 필수는 서비스 이용약관·개인정보 수집 및 이용(`2026-11`) 두 개. 위치정보 이용약관은 가입과 따로 `2026-11`이 시행 중이고, 데모 계정은 아직 동의하지 않았다. 테스트는 `store.setLocationTerms("2027-01")`로 새 버전을, `null`로 시행 중인 약관 없음을 만든다 |

장소 이름·주소·사진은 화면 검토용 예시이며 실제 업소가 아니다. 사진·글꼴 출처는 [ASSETS.md](../ASSETS.md).

## Mock 패널

개발 중 특정 상황을 만들어 화면을 확인하는 도구다. 화면 오른쪽 아래 **Mock** 버튼으로 연다(모바일은 하단 메뉴 위). 배경은 [결정 0008](decisions/0008-mock-panel.md).

- **보이는 때**: `pnpm dev`(개발 서버)에서는 항상, 빌드 결과에서는 `NEXT_PUBLIC_MOCK_PANEL=1`로 빌드했을 때만. 배포한 데모에서는 숨겨진다.
- **동작**: 패널은 저장소의 개발용 메서드([store/dev.ts](../src/lib/mock/store/dev.ts))를 부르고, 앱이 데이터를 다시 읽게 한다. 설정은 저장소에 함께 저장되어 새로고침해도 유지된다.

| 섹션 | 할 수 있는 것 |
|---|---|
| 현재 세션 | 누구로 로그인했는지 확인, 세션 강제 만료, 로그아웃 |
| 지도 | 성수 일대로 홈 지도 열기. 새 지도는 서울시청에서 시작하고 예시 장소는 성수 일대에 있다 |
| 계정 | 데모 계정으로 로그인, 새 사람으로 가입 시작, 이 브라우저에서 만든 다른 계정으로 로그인(다른 회원 입장에서 보기), 내 프로필 공개/비공개 전환 |
| 관계·알림 | 다른 회원이 나를 팔로우(비공개면 요청, 공개면 새 팔로워 알림), 내가 보낸 팔로우 요청을 상대가 승인·거절 |
| 운영 조치 | 내 프로필·내 리뷰 노출 제한/해제(운영자 조치 대신) |
| 프로필 | 이 계정의 프로필 목록과 전환(이 탭만), 자동 이름으로 프로필 하나 추가, 5개까지 채우기(한도 확인). 프로필 삭제 코드도 메일함에 온다 |
| 로그인 수단 | 데모 계정에 비밀번호 설정(`surfer@example.com` / `plasurf-demo`), 다음 소셜 연결을 충돌로. 데모 계정은 카카오만 연결돼 있어 네이버·구글 로그인은 새 가입으로 간다(이메일은 직접 입력, `surfer@example.com`을 넣고 코드를 맞히면 "이미 가입된 이메일이에요.") |
| 탈퇴 | 코드 없이 내 계정 탈퇴 예약, 계정 목록에 예약 상태 표시, 예약한 계정 다시 로그인(취소 화면으로), 복구 마감 지나게 하기, 예약 해제, 다시 로그인한 뒤 취소 시간(10분) 끝내기 |
| 메일함 | 보낸 것으로 처리된 메일(가입·탈퇴 코드, 비밀번호 링크). 유효한 비밀번호 링크는 **링크 열기**로 연다. 가입 코드 만료시키기, 발송 한도 초기화 |
| 장애 주입 | 모든 요청 실패, 특정 함수(`영역.함수`)만 실패(종류 선택), 사진 변환 실패, 다음 사진 첨부는 아직 준비 중(`409 MEDIA_NOT_READY`, 한 번), 저장 공간 가득 참, 응답 속도(80ms·1초·3초) |
| 시간 이동 | 저장소 시계를 +1일·+7일·+30일 앞당기기, 되돌리기. 로그인 세션은 유지된다 |
| 데이터 | 데모 데이터와 리뷰 임시 글 초기화 |

- 시간 이동은 저장소의 판단(NEW 7일, OPEN 30일, 인증 코드 10분, 사용자명 보호 30일, 세션 만료)에 적용된다. 화면의 "며칠 전" 같은 표시는 실제 시각을 쓰므로 어긋날 수 있다.
- "특정 함수만 실패"는 `MOCK_FAILURE` 코드와 고른 종류의 `DataError`를 낸다. 화면의 오류·재시도 처리를 종류별로 확인할 때 쓴다.

## 테스트 훅

| 훅 | 쓰는 곳 | 용도 |
|---|---|---|
| `setMockEngine(engine)` | 단위 테스트 | 데이터 클라이언트가 쓸 저장소를 지정(메모리 저장소로 격리) |
| `window.__plasurfStore` | e2e, 브라우저 확인 | 저장소 메서드를 직접 불러 데이터를 준비(입력과 답은 계약 타입, 예: `updatePlaceRecord("p1", { representativeReview: { text }, expectedReview: null })`) |
| `window.__plasurfRequests` | e2e, 브라우저 확인 | 이 탭이 가짜 서버에 보낸 요청(`GET /me/place-records/p1` 형식, 최근 500개). 화면이 어떤 요청을 몇 번 보내는지 셀 때 쓴다 |
| `window.__plasurfFailures` | e2e | `{ "records.mine": { code, message, kind? } }`처럼 `영역.함수` 이름으로 실패를 주입 |
| Mock 패널의 저장소 메서드 | e2e | `store.startNewSignup()`, `store.setRestriction(...)`, `store.receiveFollow()`, `store.setFailure(...)`, `store.shiftClock(...)` 등 패널과 같은 시나리오를 코드로 준비 |

## 정책과 정확히 맞출 수 없는 것

모의 저장소는 정책의 판단 규칙은 따르지만, 서버 집계가 필요한 값은 고정 예시를 쓴다.

- 장소의 저장 수(정책: 볼 수 있는 프로필만 센 값), HOT의 주간 저장 수(정책: 같은 시·군·구의 최근 7일 공개 저장, 최소 5개 프로필), OPEN의 실제 개업일
- HEIC는 받지 않는다(이름·형식·내용 모두로 판단). 5천만 화소를 넘는 사진은 `IMAGE_TOO_LARGE`다. 표시용 변환은 브라우저 저장 공간에 맞춰 긴 변 1,280px JPEG로 만든다(실제 서버는 2,048px WebP).
- 인증 메일은 실제로 보내지 않고 Mock 패널 메일함에만 남는다. 이미지 서명 URL의 5분 유효기간은 없다. 로그인 실패 제한은 정책이 수치를 정하지 않아 모의 저장소가 임시로 정했다(같은 주소 5번 연속 실패부터 30초, 실패마다 두 배, 최대 15분, 429와 `Retry-After`). 세션 쿠키는 모의 저장소의 세션이 대신하고, Access 토큰은 가짜 서버가 발급·검증한다. 탈퇴 예약 중 다시 로그인하면 복구 전용 쿠키 대신 모의 저장소에 복구 상태(10분, 복구 마감이 먼저면 마감까지)를 둔다. 예약 뒤 30일이 지나도 파기는 하지 않고 숨긴 채로 둔다.

정책과의 남은 차이 전체는 `plasurf-docs`의 정책 재사용 검토(`policies/policy-review.md`)에서 관리한다.
