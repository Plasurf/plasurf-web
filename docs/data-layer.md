# 데이터 계층 계약

화면이 쓰는 데이터 함수의 목록과 규칙이다. 함수와 타입은 `plasurf-docs`의 제품 정책(`policies/product-policy.md`)의 용어와 규칙으로 정했고, 운영 API 경로나 응답 형태에 묶이지 않는다. 운영 API를 붙일 때 이 문서가 웹 쪽의 요구 사항 목록이 된다.

- 타입: [lib/data/types.ts](../src/lib/data/types.ts)
- 영역별 클라이언트: `lib/data/<영역>.ts`. 각 파일에 `<영역>Client` 타입(함수 목록)과 현재 구현이 함께 있다.
- 구현은 영역별로 회원 API 호출(`dataClient` + `lib/api`)로 옮기는 중이다. 아직 옮기지 않은 영역은 `mockClient`로 [모의 저장소](mock-store.md)를 직접 부른다. 배경은 [결정 0001](decisions/0001-data-layer.md), [결정 0009](decisions/0009-member-api-and-fake-server.md).

## 공통 규칙

- **행위자**: 모든 함수는 현재 로그인한 프로필로 동작한다. 장소 함수(`places`)만 비회원도 부를 수 있다.
- **입력 기준**: 글자 수는 앞뒤 공백을 지우고 NFC로 정규화한 뒤 코드 포인트 수로 센다([text.ts](../src/lib/data/text.ts)). 화면의 글자 수 표시와 저장 검증이 같은 함수를 쓴다. 문자열 `length`나 HTML `maxLength`를 쓰지 않는다.
- **결과는 사본**: 함수 결과는 매번 새 객체다. 받은 값을 고쳐도 저장소에 영향이 없다.
- **실패**: 모두 `DataError(code, message, kind)`로 던진다([errors.ts](../src/lib/data/errors.ts)). `message`는 화면에 그대로 보여줄 수 있는 문장이다.
- **열람 권한**: 다른 프로필의 기록은 조회 시점의 공개 범위·팔로우·차단·노출 제한을 적용한 결과만 돌려준다. 볼 수 없는 항목은 목록에서 빠지거나 `forbidden`·`notFound`가 된다.
- **커서 목록**: 화면은 커서로 이어 읽는 목록을 `useCursorList`(`shared/query/cursor-list.ts`)로 읽는다. 지금까지 읽은 페이지가 `items`에 순서대로 모이고, 다음 페이지 요청이 `INVALID_CURSOR`로 거절되면 첫 페이지부터 다시 읽는다(API: 페이지 조회). 커서는 받은 `nextCursor`를 그대로 넘기는 불투명한 문자열이다. API 페이지를 화면 타입으로 옮길 때는 `toPage(page, convert)`(`lib/api/convert.ts`)를 쓴다.

## 영역별 함수

### 계정 — `accounts`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `session()` | 현재 세션: 비회원 / 가입 필요 / 회원. 갱신 쿠키로 Access 토큰을 받으면 회원, 아니면 가입 세션이 있는지 확인 | `POST /auth/session/refresh`, `GET /me/account`, `GET /signup-sessions/current` |
| `login(email, password)` | 이메일·비밀번호 로그인. 틀리면 `INVALID_CREDENTIALS`(이유 구분 없음), 탈퇴 예약 중이면 409 `WITHDRAWAL_PENDING`(탈퇴 취소 화면으로) | `POST /auth/session` |
| `logout()` | 이 로그인 세션 종료, 토큰을 버림 | `DELETE /auth/session` |
| `startSocialLogin(provider)` | 카카오·네이버·구글 로그인 시작, 결과 화면 주소 반환 | `POST /auth/oauth/{provider}/login` |
| `startEmailSignup()` | 이메일 가입 시작(가입 세션) | `POST /signup-sessions` |
| `checkUsername(username)` | 사용자명을 지금 쓸 수 있는지(회원·가입 중). 선점하지 않음. 이미 쓰이는 이름은 내 것이어도 `false`(프로필 편집은 바꾸지 않은 이름을 확인하지 않음) | `POST /profile-username-checks` |
| `account()` | 내 계정의 등록 이메일·연결한 소셜 공급자·비밀번호 설정 여부 | `GET /me/account` |
| `linkProvider(provider)` | 소셜 로그인 수단 연결 시작(공급자마다 하나, 해제는 아직 없음) | `POST /auth/oauth/{provider}/link` |
| `requestPasswordReset(email)` | 비밀번호 설정 링크 요청. 계정이 있는지와 관계없이 같은 응답. 주소당 1시간 3회, 링크는 30분 | `POST /auth/password-reset-requests` |
| `validateResetLink(token)` | 링크를 아직 쓸 수 있는지(만료 시각). 아니면 `LINK_INVALID` | `POST /auth/link-validations` |
| `resetPassword(token, password)` | 새 비밀번호 설정. 계정의 모든 세션이 끝나고 다시 로그인 | `POST /auth/password-resets` |
| `signupContext()` | 가입 중인 세션의 만료 시각, 현재 필수 동의 문서(코드·버전·제목·링크), 인증된 이메일. 화면은 API가 준 제목과 링크를 표시하고 동의는 코드·버전으로 제출 | `GET /signup-sessions/current` |
| `consentDocument(code, version)` | 게시된 동의 문서 한 버전의 제목과 원문(Markdown). 로그인 없이 읽으며 결과가 같음. 없거나 게시 전·보관이 끝난 버전은 `NOT_FOUND`. 가입 동의의 링크 `/legal/{code}/{version}` 화면이 씀 | `GET /consent-documents/{code}/{version}` |
| `sendSignupCode(email)` | 인증 코드 발송. 새 코드를 보내면 이전 코드는 쓸 수 없음. 가입된 주소인지는 알려주지 않음 | `POST /signup-sessions/current/email-challenges` |
| `verifySignupCode(email, code)` | 지금 가입 세션의 인증 요청(`challengeId`)에 코드를 확인. 성공한 코드는 다시 쓸 수 없음 | `POST /signup-sessions/current/email-verifications` |
| `locationConsent()` | 내 계정의 현재 위치 이용 동의: 시행 중인 위치정보 이용약관(없으면 `null`)과 그 버전에 동의했는지. 모든 프로필이 같음 | `GET /me/location-consent` |
| `acceptLocationConsent(version)` | 보여 준 약관 버전에 동의. 시행 버전이 바뀌었으면 409 `LOCATION_CONSENT_CHANGED`, 시행 중인 약관이 없으면 503 `CONSENT_DOCUMENT_UNAVAILABLE` | `PUT /me/location-consent` |
| `withdrawLocationConsent()` | 동의 철회. 철회할 동의가 없어도 성공 | `DELETE /me/location-consent` |
| `completeSignup(account)` | 계정·첫 프로필·동의를 한 번에 만들고 회원 세션 반환. 동의는 서비스 이용약관과 개인정보 수집 및 이용 두 문서를 정확히 한 번씩 보냄(위치정보 이용약관은 가입에서 받지 않음). 이메일은 가입 세션에서 인증된 주소를 씀. 이메일 가입은 비밀번호를 함께 보냄 | `POST /signup-sessions/current/complete` |
| `sendWithdrawalCode()` | 탈퇴 인증 코드를 등록 이메일로 발송. 계정당 10분에 5회 | `POST /me/account/withdrawal/email-challenges` |
| `scheduleWithdrawal(challengeId, code)` | 탈퇴 예약. 모든 프로필과 콘텐츠가 숨겨지고 세션이 끝남. 복구 마감(`recoveryDeadline`, 30일 뒤) 반환 | `POST /me/account/withdrawal` |
| `withdrawalRecovery()` | 탈퇴 예약 중인 계정이 다시 로그인한 뒤(복구 전용 쿠키) 취소할 수 있는 마감 시각. 쿠키가 없거나 만료되면 `WITHDRAWAL_RECOVERY_UNAVAILABLE` | `GET /auth/withdrawal-recovery` |
| `cancelWithdrawal()` | 탈퇴를 취소하고 기본 프로필로 바로 로그인(새 세션) | `POST /auth/withdrawal-recovery` |
| `switchProfile(profileId)` | 이 탭이 내 다른 프로필로 활동(다른 탭은 그대로) | `POST /auth/session/profile` |

한도: 코드 10분·10회(`SIGNUP_CODE_MINUTES`, `SIGNUP_CODE_ATTEMPTS`), 같은 주소로 10분에 5회 발송(`SIGNUP_SENDS_PER_10_MINUTES`, 넘으면 429 `EMAIL_CHALLENGE_RATE_LIMITED`). 이메일은 대소문자를 구분하지 않고, 인증만으로 주소를 선점하지 않는다. 발송은 가입 여부와 관계없이 같고, 코드가 맞은 뒤에야 중복을 확인한다(틀린 코드는 가입된 주소여도 `EMAIL_CODE_INVALID`). 이미 가입된 주소면 `verifySignupCode`가 409 `SIGNUP_EMAIL_IN_USE`로 실패하고 그 코드는 무효가 되며, 가입 세션은 남아 다른 주소로 코드를 받을 수 있다. 코드 확인 뒤 다른 가입이 같은 주소를 먼저 쓰면 `completeSignup`도 같은 오류를 낸다. 화면은 두 경우 모두 "이미 가입된 이메일이에요."만 보여주고, 1단계(이메일)에서 다른 주소를 받는다. 코드 확인 단계의 중복이면 프로필 입력으로 넘어가지 않는다. 사용자명은 [username.ts](../src/lib/data/username.ts) 규칙을 따른다.

탈퇴: 탈퇴 예약 중인 계정이 마감(`RECOVERY_DAYS`) 안에 다시 로그인하면 회원 세션 대신 복구 전용 쿠키를 받는다(OAuth 결과 `withdrawalPending`, 비밀번호 로그인은 409 `WITHDRAWAL_PENDING`). 이 쿠키로 `RECOVERY_SESSION_MINUTES`(10분) 안에, 복구 마감이 먼저 오면 마감 전까지 취소할 수 있다. 화면은 `recoveryDeadline`으로 안내한다. 마감이 지나면 로그인 결과는 `accountUnavailable`이다. 예약 중에는 다른 회원에게 프로필·기록·게시글이 보이지 않는다.

비밀번호: NFC 정규화 후 코드 포인트 10~128자(`MIN_PASSWORD`, `MAX_PASSWORD`), 앞뒤 공백도 비밀번호의 일부다. 문자 조합은 강제하지 않고 흔한 비밀번호는 거절한다(`PASSWORD_INVALID`, [password.ts](../src/lib/data/password.ts)).

로그인 수단: 소셜 로그인은 공급자와 외부 식별자로 연결된 계정이 있으면 로그인되고, 없으면 그 공급자로 가입을 시작한다(`signupRequired`). 가입 세션은 `email: null`, `emailVerified: false`, `challenge: null`로 시작하고 등록 이메일은 사용자가 직접 입력한다. 기존 계정에 연결하려면 그 계정으로 로그인한 뒤 계정 설정에서 연결한다.

인증 코드 오류: 틀린 코드는 `EMAIL_CODE_INVALID`(같은 코드로 다시 입력), 만료·소진·이미 쓴 코드는 `EMAIL_CHALLENGE_UNAVAILABLE`(새 코드를 받아야 함).

### 장소 — `places`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `search(query, cursor?)` | 이름 검색(페이지). 폐업 장소 제외. 화면은 첫 페이지를 씀 | `GET /places` |
| `inCategory(code, cursor?)` | 한 카테고리의 장소(페이지). 내가 저장한 장소도 포함하고 카드는 `savedByMe`로 표시. 탐색의 유형 화면이 **더 보기**로 이어 읽음 | `GET /places?categoryCode=…` |
| `searchArea(area, query)` | 지도 영역 안의 이름 검색(중심에서 가까운 순) | `GET /places/map` |
| `followingInArea(area)` | 영역 안에서 내가 팔로우하는 사람이 저장한 장소(회원만) | `GET /places/map?scope=following` |
| `get(placeId)` | 장소 상세와 소개, 내 기록(비회원은 `myRecord: null`, 기록이 없는 회원은 빈 기록). 폐업 장소도 열림. 순서가 있는 사진 목록, 도로명·지번주소, 행정구역, 방문 안내 포함. `following`은 저장한 지인 수·지인 리뷰 수(목록 전체 기준, 비회원은 `null`)로, 지도 핀 카드가 선택 뒤 읽음 | `GET /places/{placeId}` |
| `savers(placeId, cursor?)` | 이 장소를 저장한 지인(페이지) | `GET /places/{placeId}/savers?scope=following` |
| `options()` | 카테고리와 저장 아이콘 목록 | `GET /place-options` |
| `highlights(bounds)` | 지도 영역 안의 NEW·OPEN·HOT(종류마다 최대 20곳). NEW는 리뷰 ID와 최초 작성 시각만, HOT은 이번 주 저장 수만 준다. 비회원에게는 OPEN만 | `GET /discovery/map-highlights` |
| `recommended(cursor?)` | 장소 추천: 공개 프로필 5곳 이상이 전체 공개로 저장한 곳을 저장 수 내림차순, 같으면 장소 ID 내림차순(폐업·내가 저장한 곳 제외, 비회원은 빈 목록이라 요청하지 않음). 피드 옆 추천과 탐색 첫 화면의 추천 영역(결과가 있을 때만)이 첫 페이지(100곳)를 씀 | `GET /discovery/places` |

위치: 장소 요약의 `address`는 도로명주소이며 없으면 `null`이다. 상세 화면은 도로명 → 지번 → 확인된 행정구역 순으로 위치를 보여주고, 주소가 있을 때만 복사할 수 있다(`features/places/location.ts`).

기간: NEW는 대표 리뷰 최초 작성 후 7일(`NEW_DAYS`), OPEN은 개업 후 30일(`OPEN_DAYS`). 수정만으로 NEW가 다시 붙지 않는다.

### 내 장소 기록 — `records`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `mine("saved" \| "recorded")` | 내가 저장한 장소 / 기록을 남긴 장소(저장·기록 목록 화면). 모든 페이지를 차례로 이어 읽음 | `GET /me/place-records` |
| `get(placeId)` | 한 장소의 내 기록. 기록이 없으면 API가 기본값(200, `visibility: public`)을 주고, 404는 장소가 없을 때다 | `GET /me/place-records/{placeId}` |
| `update(placeId, patch)` | 저장·메모·방문 상태·공개 범위·저장 아이콘·대표 리뷰 중 보낸 항목만 변경 | `PATCH /me/place-records/{placeId}` |
| `friendsReviews(placeId, cursor?)` | 이 장소에 대한 지인의 대표 리뷰(페이지) | `GET /places/{placeId}/representative-reviews?scope=following` |
| `review(reviewId)` | 대표 리뷰 하나(지도 NEW 핀이 고른 리뷰) | `GET /representative-reviews/{reviewId}` |

카드의 내 기록: 카드는 장소 요약의 `viewer`로 그린다. 저장 여부는 `savedByMe`(`SaveButton`의 `savedByMe`), 피드 리뷰 카드의 ‘가고 싶어요’는 `visitStatus`(현재 프로필의 방문 상태, 기록 공개 범위와 무관)다. 기록을 바꾸면 `features/places/cache.ts`가 피드에 있는 같은 장소의 `visitStatus`·`savedByMe`를 바로 고치고 다시 읽는다. 기록 전체가 필요한 곳만 `useMyPlaceRecord`가 장소 상세의 `myRecord`나 `records.get`을 쓴다. 카드마다 기록을 따로 읽거나 전체 목록(`mine`)에서 찾지 않는다.

리뷰 버전: 대표 리뷰는 내용이 바뀔 때마다 `version`이 바뀐다. 작성자의 기록, 다른 회원이 읽는 리뷰, 신고가 모두 같은 버전을 쓴다. 신고는 화면에 보인 리뷰·게시글·프로필(`ProfileView.version`)의 버전으로 보내고, 그사이 바뀌었으면 `REPORT_CONTENT_CHANGED`로 최신 내용을 다시 확인하게 한다. 리뷰를 쓰거나 고치거나 지울 때는 화면에서 본 리뷰를 `expectedReview`로 함께 보낸다(새 리뷰는 `null`, `reviewVersion(review)`). 그사이 다른 곳에서 바뀌었으면 `REVIEW_CHANGED`(conflict)이고, 화면은 쓰던 내용을 그대로 두고 최신 기록을 다시 읽는다. 리뷰를 바꾸지 않는 요청(저장·메모 등)에는 보내지 않는다.

규칙: 각 항목은 독립이다. 공개 범위는 전체 공개·친한 친구·나만 보기이고, 친한 친구 기록은 작성자가 친한 친구로 지정한 프로필만(비공개 프로필이면 그중 승인된 팔로워만) 본다. 저장을 해제하면 저장 아이콘만 지워지고 나머지는 남는다. 기록을 처음 만들면 공개 범위는 전체 공개로 시작하고 이후 유지된다. 빈 새 리뷰는 거절하고(`REVIEW_EMPTY`), 기존 리뷰를 모두 비우면 삭제한다. 고쳐도 리뷰 ID와 최초 작성 시각은 유지되고, 삭제 후 다시 쓰면 새 ID다. 노출 제한은 고쳐도 풀리지 않는다. 한도: 메모 500자(`MAX_MEMO`), 리뷰 2,000자(`MAX_REVIEW_TEXT`), 사진 10장(`MAX_REVIEW_PHOTOS`), 별점 1~5점 0.5점 단위.

### 피드와 게시글 — `feed`, `posts`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `feed.home(cursor?)` | 팔로우하는 사람의 게시글·대표 리뷰를 정책 순서로 섞은 목록(페이지, 내 글은 넣지 않음). 화면은 **더 보기**로 다음 페이지를 읽음 | `GET /feed/home` |
| `posts.atPlace(placeId, cursor?)` | 이 장소의 게시글(페이지, 팔로우한 사람과 공개 프로필) | `GET /places/{placeId}/posts` |
| `posts.create(post)` | 게시글 작성. `attemptKey`가 같은 시도를 재전송해도 글은 하나 | `POST /places/{placeId}/posts` (`Idempotency-Key`) |
| `posts.get(postId)` | 게시글 하나(수정 화면용) | `GET /posts/{postId}` |
| `posts.update(postId, change)` | 내 게시글의 본문·사진 수정. 장소는 바꿀 수 없음. 내용이 바뀌면 `updatedAt`·`version`이 바뀜 | `PATCH /posts/{postId}` |
| `posts.delete(postId)` | 내 게시글 삭제 | `DELETE /posts/{postId}` |

순서: 시각 내림차순, 같으면 게시글 먼저, 같은 종류면 ID 내림차순([feed-order.ts](../src/lib/data/feed-order.ts)). 게시글은 작성자 프로필의 공개 설정을 따른다. 한도: 2,000자(`MAX_POST_TEXT`), 사진 10장(`MAX_POST_PHOTOS`). 수정은 작성 프로필만 할 수 있고, 비우고 저장하면 `POST_EMPTY`로 거절하고 마지막 저장본을 유지한다. 수정해도 목록 위치는 작성 시각 기준이다. `version`은 그대로 비교만 하는 문자열이라, 화면은 `updatedAt`이 `createdAt`과 다르면 `수정됨`을 표시한다.

작성 재시도: 작성기는 같은 내용으로 다시 올릴 때 같은 `attemptKey`를 쓰고, 내용을 바꾸면 새 키를 만든다. 같은 키에 다른 내용이면 `IDEMPOTENCY_KEY_CONFLICT`, 그 키로 만든 글이 삭제됐으면 `IDEMPOTENCY_RESULT_GONE`, 서버가 아직 처리 중이면(`IDEMPOTENCY_IN_PROGRESS`) 클라이언트가 같은 키로 잠시 뒤 다시 보낸다. 키는 글을 쓴 뒤 24시간(`POST_KEY_HOURS`) 유효하다.

### 프로필 — `profiles`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `me()` / `updateMe(patch)` | 내 프로필 읽기·수정(사용자명·닉네임·소개·사진·공개 여부) | `GET`·`PATCH /me/profile` |
| `get(profileId)` | 다른 프로필. 목록을 볼 수 없으면 팔로워·팔로잉 수는 `null` | `GET /profiles/{profileId}` |
| `search(query, cursor?)` | 사용자명 검색(차단·노출 제한 제외) | `GET /profiles?q=` |
| `connections(profileId, direction, cursor?)` | 팔로워·팔로잉(페이지). 이름·사진만(`ProfileRef`) | `GET /profiles/{profileId}/connections` |
| `savedPlaces(profileId)` | 그 프로필이 공개한 저장 장소. 프로필 지도가 전부 그리므로 모든 페이지를 이어 읽음 | `GET /profiles/{profileId}/saved-places` |
| `review(profileId, placeId)` | 그 프로필의 대표 리뷰. 없으면 `REVIEW_NOT_FOUND` | `GET /places/{placeId}/representative-reviews?profileId=` |
| `mine()` | 내 계정의 활성 프로필(기본 프로필 표시) | `GET /me/profiles` |
| `create({ username, nickname? })` | 프로필 추가(공개로 시작, 비어 있음). 이 탭의 프로필은 그대로. 5개면 `PROFILE_LIMIT_REACHED` | `POST /me/profiles` |
| `setDefault(profileId)` | 다음 로그인이 시작할 프로필 | `PUT /me/default-profile` |
| `sendDeletionCode(profileId)` | 프로필 삭제 코드를 등록 이메일로 발송 | `POST /me/profiles/{profileId}/deletion/email-challenges` |
| `delete(profileId, { challengeId, code, replacementDefaultProfileId? })` | 프로필 삭제. 기본 프로필이면 대신할 프로필을 지정. 마지막 프로필은 `LAST_PROFILE`. 이 탭이 그 프로필이었으면 기본 프로필 토큰으로 갱신 | `POST /me/profiles/{profileId}/deletion` |

한도: 닉네임 20자(`MAX_NICKNAME`), 소개 200자(`MAX_BIO`). 바꾼 사용자명은 30일 동안 다른 사람이 쓸 수 없다.

여러 프로필: 한 계정에 활성 프로필은 기본 프로필을 포함해 5개까지(`MAX_PROFILES`)다. 저장·리뷰·게시글·팔로우·차단·알림은 프로필마다 따로다. 탭마다 다른 프로필을 쓸 수 있다. Access 토큰에 프로필이 담기고, 웹은 탭이 고른 프로필을 `sessionStorage`에 두었다가 갱신할 때 보낸다(그 프로필이 삭제됐으면 `profileId` 없이 갱신해 기본 프로필로). 만들 때 5개를 넘으면 `PROFILE_LIMIT_REACHED`(전환 창이 한도와 삭제 방법을 안내), 마지막 프로필 삭제는 `LAST_PROFILE`(계정 탈퇴 안내로 연결)이다. 화면 캐시는 프로필마다 나뉜다(`sessionScope`). 삭제한 프로필의 콘텐츠·관계는 지워지고 사용자명은 30일 동안 아무도 쓸 수 없다.

### 관계 — `relationships`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `get(profileId)` | 그 프로필과의 관계(팔로우 상태, 요청 ID, 친한 친구, 차단) | `GET /profiles/{profileId}/relationship` |
| `follow(profileId)` / `unfollow(profileId)` | 공개 프로필은 바로 팔로우, 비공개는 요청 | `PUT`·`DELETE /me/follows/{profileId}` |
| `requests("received" \| "sent")` | 받은·보낸 팔로우 요청(모든 페이지) | `GET /me/follow-requests` |
| `decideRequest(requestId, decision)` | 받은 사람이 승인·거절, 보낸 사람이 취소. 한 번만 | `POST /me/follow-requests/{requestId}/decisions` |
| `closeFriends()` / `setCloseFriend(profileId, on)` | 친한 친구 목록(모든 페이지)·지정(팔로우 중인 사람만) | `GET /me/close-friends`, `PUT`·`DELETE /me/close-friends/{profileId}` |
| `blocked()` / `block(profileId)` / `unblock(profileId)` | 차단. 차단하면 양쪽 팔로우·친한 친구·요청 정리, 해제해도 복구 안 함 | `GET /me/blocks`, `PUT`·`DELETE /me/blocks/{profileId}` |
| `suggestions()` | 팔로우 추천(첫 페이지) | `GET /discovery/profiles` |

### 신고 — `safety`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `snapshot(target)` | 화면에 버전이 없을 때만: 대상(프로필·게시글·대표 리뷰)을 다시 읽어 그 `version`과 신고 창에 보여줄 내용(`preview`)을 줌. 신고 창은 그 내용을 보여준 뒤 신고하게 함 | `GET /profiles/{id}`, `/posts/{id}`, `/representative-reviews/{id}` |
| `report({ target, version, reason, note? })` | 신고 접수. 같은 버전을 다시 신고하면 기존 접수를 돌려줌(`alreadyReported`) | `POST /reports` (새 접수 201, 기존 접수 200) |

대상은 프로필·게시글·대표 리뷰다. 화면을 연 뒤 내용이 바뀌었으면 `REPORT_CONTENT_CHANGED`. 설명은 1,000자(`MAX_REPORT_NOTE`).

### 알림 — `notifications`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `list()` | 알림 목록(모든 페이지)과 읽지 않은 수(첫 페이지 값). 목록을 읽어도 읽음이 되지 않음 | `GET /me/notifications` |
| `open(id)` | 알림 하나를 읽음으로 처리 | `PUT /me/notifications/{id}/read` |

종류: 팔로우 요청 받음, 보낸 요청 승인됨, 새 팔로워. 처리할 수 있는 요청에만 `followRequestId`가 있다. 알림의 상대(`actor`)를 더 보여줄 수 없으면 `null`이고, 화면은 "알 수 없는 회원"으로 표시한다.

### 사진 — `media`

| 함수 | 하는 일 | 회원 API |
|---|---|---|
| `upload(file)` | 실제 형식을 확인하고 표시용으로 변환해 현재 프로필의 사진으로 보관. 업로드 주소는 계정당 직전 60분 60회까지 발급되고, 넘으면 429 `MEDIA_UPLOAD_RATE_LIMITED`와 `Retry-After`의 대기 시간을 안내 | `POST /media/uploads` → 발급된 주소로 파일 전송 → `GET /media/{mediaId}`가 `ready`일 때까지 확인 |

허용: JPEG·PNG·WebP 정지 이미지, 장당 20MiB(`MAX_IMAGE_BYTES`)와 5천만 화소(`MAX_IMAGE_PIXELS`, 서버가 검사). HEIC는 받지 않고 "기기에서 JPG, PNG, WebP로 바꿔 올려 주세요"라고 안내한다(파일 선택 창의 `accept`에서 HEIC를 빼 iPhone 브라우저는 JPEG로 넘겨준다). GIF와 움직이는 이미지는 거절한다. 형식은 파일 이름이 아니라 내용으로 판단한다. 올라간 사진은 같은 프로필의 프로필 사진·리뷰·게시글에 연결할 수 있다. 업로드 전 빠른 확인용으로 `imageProblem(file)`을 쓴다.

실패: 선언한 형식·크기가 맞지 않으면 발급 단계에서 `IMAGE_INVALID`. 파일을 올린 뒤 서버가 실제 내용을 읽고 거절하면 상태가 `failed`가 되고, 클라이언트가 그 이유를 `IMAGE_TYPE_UNSUPPORTED`(형식·움직이는 이미지)·`IMAGE_TOO_LARGE`·`IMAGE_CONVERSION_FAILED`(손상·변환 실패)로 바꾼다.

회원 사진 표시: API는 사진을 `{ id, accessPath }`로 준다. 클라이언트가 회원 토큰을 붙여 그 경로를 내려받아 화면에 쓸 주소로 바꾼다(`lib/api/media.ts`, 같은 경로는 한 번만). 가짜 서버는 저장된 주소로 바로 보낸다. 프로필 사진은 프로필 조회와 같은 조건으로 열리고(숨겨진 프로필은 404, 같은 계정의 활성 프로필은 노출 제한 중에도 열림), 열리지 않으면 목록을 실패시키지 않고 `photo: null`로 바꿔 기본 이미지를 보여 준다.

## 오류 코드

| kind | code |
|---|---|
| `invalid` | `PASSWORD_INVALID` `EMAIL_CHALLENGE_RATE_LIMITED` `EMAIL_CODE_INVALID` `USERNAME_INVALID` `REVIEW_EMPTY` `POST_EMPTY` `IMAGE_INVALID` `IMAGE_TYPE_UNSUPPORTED` `IMAGE_TOO_LARGE` `IMAGE_ANIMATED` `MEDIA_UPLOAD_RATE_LIMITED` `INVALID_CURSOR` `VALIDATION_FAILED` |
| `unauthenticated` | `AUTHENTICATION_REQUIRED` `INVALID_CREDENTIALS` `ACCESS_TOKEN_EXPIRED` `SESSION_UNAVAILABLE` `SIGNUP_SESSION_UNAVAILABLE` `WITHDRAWAL_RECOVERY_UNAVAILABLE` |
| `forbidden` | `FORBIDDEN` |
| `notFound` | `NOT_FOUND` `LINK_INVALID` `REVIEW_NOT_FOUND` |
| `conflict` | `PROFILE_LIMIT_REACHED` `LAST_PROFILE` `PROFILE_UNAVAILABLE` `WITHDRAWAL_PENDING` `REVIEW_CHANGED` `MEDIA_NOT_READY` `MEDIA_NOT_AVAILABLE` `IDEMPOTENCY_KEY_CONFLICT` `IDEMPOTENCY_RESULT_GONE` `IDEMPOTENCY_IN_PROGRESS` `EMAIL_CHALLENGE_UNAVAILABLE` `SIGNUP_EMAIL_IN_USE` `SIGNUP_EMAIL_VERIFICATION_REQUIRED` `SIGNUP_CONSENTS_CHANGED` `LOCATION_CONSENT_CHANGED` `USERNAME_UNAVAILABLE` `FOLLOW_REQUEST_RESOLVED` `REPORT_CONTENT_CHANGED` |
| `unavailable` | `SERVICE_UNAVAILABLE`(신고 증빙 복사 실패) `CONSENT_DOCUMENT_UNAVAILABLE` `STORAGE_UNAVAILABLE` `IMAGE_CONVERSION_FAILED` `UPLOAD_FAILED` `NETWORK_UNAVAILABLE` `INTERNAL_ERROR` `UNEXPECTED_ERROR` |

화면은 `isDataError(error, kind)`로 분기하고, 특정 규칙에 따라 다르게 안내해야 할 때만 `code`를 본다.

## 회원 API로 옮기기

기준은 `plasurf-docs`의 회원 API 명세(`design/api`)다. 웹이 쓰는 부분은 `lib/api/contract.ts`에 직접 정의한다([결정 0010](decisions/0010-hand-written-api-contract.md)).

### API 계약

- `contract.ts`에 스키마(명세 이름 그대로)와 `Contract`(메서드 → 경로 → `path`·`query`·`header`·`body`·`response`)를 둔다. 웹이 쓰거나 가짜 서버가 응답하는 것만 둔다.
- 클라이언트(`api.GET/POST/...`)와 가짜 서버 라우트(`route(...)`)가 모두 `Contract`로 타입을 검사한다.
- 명세가 바뀌면 파일 머리의 기준 커밋부터 명세 차이를 보고, 바뀐 스키마와 API를 `contract.ts`에 옮긴 뒤 기준 커밋을 올린다. 그다음 타입 검사가 가리키는 클라이언트·변환 코드(`lib/api/convert.ts`)와 가짜 서버·모의 저장소를 고친다.
- 계약 타입에서 화면 타입(`types.ts`)으로 바꾸는 일은 클라이언트 쪽 `lib/api/convert.ts`만 한다. 가짜 서버와 모의 저장소는 계약 타입으로만 답하고 `types.ts`를 쓰지 않는다([모의 저장소](mock-store.md#저장-형태와-응답)).

1. 영역 하나를 골라 `mockClient(...)`를 `dataClient(...)`로 바꾸고, 쓸 API를 `contract.ts`에 정의한 뒤 각 함수가 `api.GET/POST/...`로 요청하게 한다. 응답은 `ok()`로 받고 `types.ts`의 타입으로 옮긴다. 회원 이미지는 `toMediaRef`로 화면 주소를 얻는다.
2. `lib/api/fake/<영역>.ts`에 같은 경로의 가짜 서버 처리 함수를 둔다. 요청의 형식(경로·쿼리·본문)을 읽어 검사하고 모의 저장소를 불러 그 답을 그대로 돌려주는 일만 한다. 저장소 메서드는 계약 타입으로 답하고, 정책 판단은 저장소에 둔다.
3. API와 의미가 다른 함수(인자, 페이지, 오류 코드)는 API에 맞춰 바꾸고 화면을 고친다.
4. e2e는 그대로 쓴다. 장애 주입 이름(`영역.함수`)도 그대로다.

`NEXT_PUBLIC_API_BASE_URL`을 지정하면 가짜 서버 대신 그 주소로 요청한다.
