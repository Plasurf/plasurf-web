# Plasurf 웹 API 설계안

현재 `plasurf-web`의 회원 화면을 실제 서버 데이터로 제공하기 위한 검토안이다. `/v1`의 장소·내 장소·계정 계약을 기준으로 삼는다. 장소 원장과 회원의 장소 기록은 별도 자원으로 두고, 검색·피드·추천은 필요한 요약을 페이지 단위로 제공한다. 아래에서 **기존**은 백엔드 컨트롤러와 계약을 확인한 경로, **확장**은 기존 계약에 추가할 필드나 쿼리, **신규**는 제안 경로다.

웹의 MSW는 `plasurf-specs` 초안을 따라 같은 오리진의 `/api/v1`과 쿠키 세션을 사용한다. 실제 `plasurf-api`는 `/v1`, Bearer Access 토큰, Refresh 쿠키를 사용한다. 웹에서 생성한 `schema.d.ts`는 프로토타입 DTO의 근거이며, 운영 요청은 `plasurf-docs`의 계약과 서버에서 생성한 OpenAPI를 기준으로 맞춘다. [웹 API 클라이언트](../src/lib/api/client.ts) · [프로토타입 OpenAPI](../../plasurf-specs/api/openapi.yaml) · [공용 API 규약](../../plasurf-docs/api/conventions.md) · [백엔드 구현 추적표](../../plasurf-api/docs/plans/tracking.md)

## 데이터의 원본과 목데이터 전환

| 현재 화면에 쓰는 데이터 | 운영 데이터의 원본과 읽기 계약 |
| --- | --- |
| 장소 ID·이름·주소·좌표와 목 카테고리 | 적재한 장소 원장과 카테고리 트리. `GET /places`, `GET /places/{placeId}`, `GET /place-categories`. 목 ID와 장소 유형 코드는 개발 fixture에서 사용한다. |
| 장소 사진·소개·영업 상태·태그·위치 안내 | 장소 원장에 연결된 운영 데이터. 장소 상세에 선택 필드로 추가하고 사진은 목록 요약에도 포함한다. 상권정보로 확보한 필드와 운영자가 확보해야 할 필드를 구분한다. 소개·사진이 없으면 `null`, 영업 상태를 모르면 `UNKNOWN`, 태그가 없으면 `[]`를 사용한다. |
| 검색어 없는 탐색 그리드 | 운영자가 정렬·발행하는 장소 모음. `GET /place-collections/discover/places`. 장소 원장과 같은 UUID를 참조한다. |
| 홈 추천 장소·프로필과 예시 추천 이유 | 추천 후보를 만드는 운영 설정과 현재 뷰어의 저장·팔로우 관계. `GET /me/recommendations/places`, `GET /me/recommendations/profiles`. 추천 이유를 표시하는 기능이 생기면 근거가 있는 유형 코드부터 정의한다. |
| 저장 인원, 저장한 지인 사진·목록, 팔로워·팔로잉 수 | 실제 저장·팔로우 관계에서 조회하거나 집계한다. 장소의 저장 인원은 표시 정책 승인 뒤 제공한다. 목 데이터의 숫자나 지인 ID를 운영 집계에 쓰지 않는다. |
| 내 저장·개인 메모·방문·리뷰·아이콘·공개 범위와 필터 미리보기 | `(profileId, placeId)`마다 하나인 `ProfilePlace`. 목록·핀·필터 집계는 같은 기록에서 계산한다. 다른 회원이 읽는 응답은 별도 DTO로 제한한다. |
| 친구·추천 계정 예시, 팔로우 관계, 피드·지인 리뷰 | 프로필 원장, 방향이 있는 팔로우 관계, 공개 열람이 가능한 대표 기록. 피드와 장소별 지인 기록은 같은 조회 자원을 쓴다. |
| 고정된 최근 알림 | 수신 프로필별 알림 이벤트. 팔로우·요청 처리의 실제 상태 전환에서 생성한다. |
| 가입 세션, 데모 이메일 코드·약관 버전, 회원과 프로필 | 계정·인증 저장소, 가입 요건과 약관 버전 및 이메일 확인 이력. 현재 서버 온보딩과 목 가입 화면의 차이를 별도 계약으로 다룬다. |
| 브라우저에 저장한 리뷰·프로필 이미지 | 처리 완료된 미디어의 ID와 조회용 URL. 첨부하지 않은 파일은 정리하며 브라우저 초안은 계정·장소별로 유지한다. |

브라우저는 사진·지도 전환과 선택 상태, 검색 입력, 팝업, 날짜와 별점 표시, 닉네임·기본 이미지 대체, 작성 초안과 사진 미리보기, 장소 링크 복사, 지도 SDK와 마커 묶기를 담당한다. 아이콘·카테고리의 코드와 선택 가능 목록은 서버 기준으로 관리하고 해당 코드를 그리는 SVG는 웹이 가질 수 있다. 데모 계정 전환·초기화와 fixture는 목 모드에 둔다. [장소 fixture](../src/lib/mock/catalog.ts) · [장소·계정 목 상태](../src/lib/mock/engine.ts) · [추천 공급 코드](../src/lib/discovery/source.ts)

## 장소 원장, 탐색, 지도

| 상태 | 경로 | 계약 |
| --- | --- | --- |
| 기존 | `GET /places?q=…`, `GET /places/{placeId}` | 검색은 `q` 필수이며 이름에서 두 글자 이상인 토큰을 하나 이상 요구한다. 검색 항목에는 `myRecord: { saved, status }`가 있다. 상세는 장소 정보만 반환한다. 상세의 쓰기 버튼은 `GET /me/places/{placeId}`로 내 기록을 읽는다. |
| 기존 | `GET /place-categories` | 활성 카테고리 트리. 화면의 장소 유형 필터는 운영 카테고리 코드나 ID로 연결한다. |
| 확장 | `GET /places?q=…&categoryId=…` | 지정 카테고리와 하위 카테고리에 속한 장소를 검색한다. 공통 검색어 규칙으로 판정한 뒤 페이지를 자른다. |
| 신규 | `GET /place-collections/{collectionCode}/places` | `discover`는 검색어 없는 탐색의 출처다. 서버가 발행한 순서와 장소 ID로 정렬한다. `q`, `categoryId`, 커서를 지원해 다른 공개 장소 모음에도 쓸 수 있다. |
| 신규 | `GET /me/following/places` | 내가 팔로우하는 프로필에서 현재 열람할 수 있는 저장 장소. 동일 장소는 한 번만 나타난다. `q`, `categoryId`, 커서를 지원한다. 가장 최근에 볼 수 있는 저장 시각과 장소 ID로 정렬한다. |
| 기존·확장 | `GET /me/places?saved=true` | 저장한 곳 범위. 이미 지원하는 이름 필터에 `categoryId`를 추가한다. |
| 신규·확장 | `GET /place-pins`, `GET /me/following/place-pins`, `GET /profiles/{profileId}/place-pins`, `GET /me/place-pins` | 탐색의 원장·큐레이션, 지인 탐색, 다른 프로필, 내 프로필에 각각 대응한다. 같은 출처의 목록과 이름·카테고리·기록 필터 의미를 공유한다. 내 저장 핀 경로는 구현되어 있다. |
| 신규 | `GET /places/{placeId}/savers?scope=FOLLOWING` | 열람 가능한 지인 저장 목록을 조회한다. 저장 시각과 프로필 ID 내림차순으로 정렬하고 커서를 쓴다. 팝업은 기본 페이지를, 장소 상세의 미리보기는 `limit=3`을 사용한다. |

`PlaceSummary`는 ID·이름·주소·대표 카테고리·좌표·대표 사진을 재사용한다. 탐색 목록의 항목에는 현재 뷰어의 `myRecord`와 `followingSaversPreview`를 추가한다. `followingSaversPreview`는 저장 목록과 같은 권한·정렬로 만든 `ProfileSummary[]` 최대 3개다. 한 페이지의 요약을 서버에서 일괄 조회하고, 상세 목록은 팝업을 열 때 첫 페이지를 요청한다. 집계 정책이 정해지면 목록과 상세는 같은 정의의 `visibleSavedMemberCount`를 선택적으로 제공한다. 목록이나 피드에서 북마크를 그리려고 전체 내 저장 목록을 가져올 필요가 없다. [탐색 쿼리](../src/features/places/queries.ts) · [저장한 지인 컴포넌트](../src/features/explore/components/place-saving-friends.tsx) · [장소 계약](../../plasurf-docs/api/places.md)

지도 조회는 현재 뷰포트의 `swLat`, `swLng`, `neLat`, `neLng`를 사용한다. 신규 핀 조회는 네 값을 함께 요구하고, 기존 내 핀의 영역 생략 동작은 유지한다. `/place-pins`의 출처는 `collectionCode=discover`와 `q=…` 중 하나다. 사진 목록과 같은 `categoryId`를 적용한다. 핀의 공통 데이터는 `{ placeId, name, latitude, longitude, iconCode }`이고 탐색 핀은 `myRecord` 요약을 함께 준다. 핀을 누르면 상세를 조회한다. 지도 이동 시 이전 요청을 취소하며 뷰포트가 달라지면 첫 페이지부터 조회한다. 기존 핀 계약과 같이 영역 경계를 포함하고 날짜변경선을 가로지르는 범위는 거부한다. [기존 내 핀 계약](../../plasurf-docs/api/profile-places.md#6-get-meplace-pins) · [현재 지인 장소 조회](../src/features/places/queries.ts)

리뷰 작성의 장소 선택창은 `GET /me/places?saved=true`의 첫 페이지를 우선 쓰고, 저장 결과가 비어 있으면 `discover` 모음을 보여 준다. 장소 이름을 입력하면 `GET /places?q=…`를 사용한다. 상단 검색도 같은 장소 검색으로 연결한다. [리뷰 작성 장소 선택](../src/features/reviews/components/place-picker.tsx) · [상단 검색](../src/shared/layout/app-shell.tsx)

## 내 장소의 저장, 수정, 조회

기존 `GET/PATCH /me/places/{placeId}`를 저장·메모·방문 상태·별점·리뷰의 공통 쓰기 경계로 사용한다. 피드·탐색·상세·프로필의 저장 버튼은 `{"saved":true}` 또는 `{"saved":false}`를 보낸다. 내 기록이 처음인 장소는 기본값을 반환하고, 원장에 없는 장소는 `404`다. 읽기 응답은 `savedAt`으로 저장 여부를 구분하며, `status`는 `NONE`, `WANT_TO_VISIT`, `VISITED`를 사용한다. 별점은 현재 서버의 정수 1~10을 유지하고 웹에서 2로 나눠 표시한다. [내 장소 계약](../../plasurf-docs/api/profile-places.md) · [장소 기록 모델 결정](../../plasurf-docs/decisions/0026-profile-place-model.md)

```http
PATCH /v1/me/places/{placeId}
Content-Type: application/json

{"status":"WANT_TO_VISIT","rating":9,"review":"좌석 간격이 넉넉해요."}
```

사진·공개 범위·저장 아이콘이 필요해지면 같은 `PATCH`에 `photoIds`, `visibility`, `savedIconCode`를 추가하고 조회에서는 순서가 있는 `photos`와 설정값을 반환한다. `photoIds: []`는 전부 제거하고 생략하면 유지한다. 대표 기록 삭제는 `rating: null`, `review: null`, `photoIds: []`를 함께 보낸다. `saved: false`는 저장 시각과 저장 아이콘을 해제하고 메모·방문 상태·대표 기록은 보존한다. 개인 메모는 공개 응답에 포함하지 않는다. 변경 검증과 사진 연결은 하나의 트랜잭션에서 처리한다. [현재 리뷰 작성](../src/features/reviews/use-review-composer.ts) · [장소 기록 정책 초안](../../plasurf-docs/policies/drafts/place-records.md)

| 웹 필터 | `GET /me/places` 및 `GET /me/place-pins`에 적용할 조건 |
| --- | --- |
| 전체 | `membership=ALL`. `SAVED OR RECORDED`를 한 번 조회하며 장소별 한 행만 반환한다. |
| 저장한 곳 | `saved=true` 또는 `membership=SAVED` |
| 기록 남긴 곳 | `membership=RECORDED`. 메모·방문 상태·별점·리뷰·사진 중 하나라도 있다. 저장 여부와 독립이다. |
| 가고 싶은 곳·다녀온 곳·방문 미설정 | `membership=ALL&status=WANT_TO_VISIT`, `VISITED`, `NONE` |
| 나만 보기 | `membership=ALL&visibility=PRIVATE`. 공개 범위 확장 뒤 제공한다. |

`membership`은 확장 쿼리다. 생략하면 기존처럼 저장한 장소를 반환한다. `saved`와 `membership`을 동시에 제출하면 400을 반환한다. 이름·카테고리·상태·공개 범위 조건은 선택한 집합과 AND로 적용한다. `SAVED`는 기존 저장 시각 순서를 유지하고 `ALL`·`RECORDED`는 수정 시각과 고유 키 내림차순으로 정렬한다. 목록과 지도는 같은 필터로 질의하고 지도에만 뷰포트 조건을 더한다.

`GET /me/place-facets?q=…`는 위 필터별로 `{ count, firstPlaceId, cover }`를 내려준다. `cover`는 그 필터와 검색어로 첫 페이지를 읽었을 때 첫 항목이 가진 대표 기록 사진 또는 장소 사진이다. 없으면 `null`이고 기본 이미지는 웹이 표시한다. 검색어가 없는 요청의 `RECORDED.count`는 프로필 헤더의 ‘내 기록’에 쓸 수 있다. 필터 간 중복이 있으므로 개수를 더해 전체 개수를 계산하지 않는다. 장소 검색·피드 카드의 `myRecord`는 저장 여부와 방문 상태만 제공하고 내 기록 팝업을 열 때 단건을 조회한다. 저장 아이콘 선택지는 신규 `GET /place-icons`에서 활성 코드와 표시 이름을 받는다. [내 필터의 현재 의미](../src/features/profiles/collection.ts) · [내 프로필 조회와 썸네일](../src/features/profiles/components/profile.tsx)

## 프로필, 관계, 대표 기록, 추천, 알림

| 상태 | 경로 | 계약 |
| --- | --- | --- |
| 신규 | `GET/PATCH /me/profile`, `GET /profiles/{profileId}` | 기본 프로필 요약에 소개·사진·팔로워·팔로잉 수를 제공한다. 내 수정은 닉네임·소개·사진 ID·공개 설정을 받는다. 다른 프로필 응답에는 `viewer.relationship`과 연결 목록의 열람 가능 여부 같은 클라이언트 표시용 결과를 포함한다. 계정 ID·이메일은 공개 프로필에 포함하지 않는다. |
| 신규 | `GET /profiles/{profileId}/connections?direction=FOLLOWERS` 또는 `FOLLOWING` | 정렬된 `ProfileSummary`와 현재 뷰어의 관계를 함께 제공한다. 목록을 열람할 수 없는 프로필과 열 수 있지만 빈 목록인 프로필을 구분한다. 추천·관계 목록의 팔로우 버튼이 행마다 프로필 상세를 다시 조회할 필요가 없다. |
| 신규 | `POST /me/following`에 `{ "profileId": "…" }`, `DELETE /me/following/{profileId}` | 관계 설정이 가능하면 바로 팔로우한다. 승인이 필요하면 대기 요청을 만들고 상태와 요청 ID를 돌려준다. 동일 관계·대기 요청은 중복 생성하지 않는다. 승인·거절·취소는 후속 `/me/follow-requests/{requestId}` 계약에 연결한다. |
| 신규 | `GET /profiles/{profileId}/places?q=…`, `GET /profiles/{profileId}/places/{placeId}/record` | 목록은 `{ place, effectiveIconCode, recordSummary, myRecord }`를 쓰며, `recordSummary`는 열람 가능한 경우에 별점·리뷰 요약·첫 사진·기록 시각을 담고 없으면 `null`이다. 프로필 요약 팝업은 같은 목록에 `limit=3`을 쓴다. 기록 팝업은 단건에서 전체 리뷰와 사진을 받는다. 단건의 열람 정책이 허용하면 저장 해제된 장소의 기록에도 접근할 수 있다. |
| 신규 | `GET /profiles/{profileId}/place-summary?q=…` | `{ visibleSavedPlaceCount }`를 카드 목록과 동일한 권한·조건으로 집계한다. 프로필 헤더의 장소 수는 `q`가 없는 집계를 사용한다. |
| 신규 | `GET /place-records?authorScope=FOLLOWING` | 홈과 `/feed`의 팔로잉 기록. `placeId` 필터를 붙이면 장소 상세의 지인 리뷰를 같은 계약으로 읽는다. 항목은 `{ record, author, place, myRecord }`이며, `record`는 공개 가능한 별점·리뷰·사진과 안정된 ID·시각을 가진다. `myRecord`는 뷰어의 북마크·방문 상태 요약이다. |
| 신규 | `GET /me/recommendations/profiles`, `GET /me/recommendations/places` | 각각 `{ profile, relationship }`과 `{ place, myRecord }`를 반환한다. 초기 후보와 순서는 운영자가 관리할 수 있다. 서버가 프로필의 본인·팔로우 중·대기 중·접근 불가 후보와 이미 저장했거나 탐색에서 제외된 장소를 필터링한 뒤 페이지를 자른다. 홈의 3명·2곳은 `limit`을 작게 쓰고, 팔로우 추천의 모두 보기는 같은 목록에서 페이지를 이어 간다. |
| 신규 | `GET /me/notifications` | `id`, `kind`, `createdAt`, `actor: ProfileSummary \| null`, `followRequestId: UUID \| null`. `FOLLOWER_ADDED`, `FOLLOW_REQUEST_RECEIVED`, `FOLLOW_REQUEST_APPROVED` 등을 이벤트 종류로 정의하고 웹에서 문구로 바꾼다. 이벤트는 실제 전환과 함께 기록하거나 트랜잭션 아웃박스로 발행하고 이벤트 키로 중복을 제거한다. 읽음 관리는 별도 기능이 채택되면 `readAt`, 읽음 PATCH 및 미확인 개수를 계약에 추가한다. |

홈 피드는 장소별 대표 리뷰와 별도로 작성한 게시글을 함께 보여준다. 대표 리뷰는 기록 자체의 `updatedAt DESC, id DESC`로 정렬하고 수정 시 항목 ID는 유지한다. 개인 메모나 북마크 변경은 이 시각을 갱신하지 않는다. 게시글은 작성 시각으로 정렬하고, 장소 ID를 필수로 받아 같은 장소에 여러 건을 허용한다. 프로토타입에서만 `GET/POST /api/v1/posts`를 쓰며, 목록의 `placeId` 조건으로 한 장소의 게시글을 읽는다. 장소가 없는 이전 테스트 게시글은 브라우저 저장소에 보관한다. 이 목록에는 유효한 장소가 연결된 게시글을 표시한다. 실제 운영 계약은 별도 확정 대상이다. 팔로우 이전 기록도 현재 열람이 가능하면 목록에 포함한다. 피드·지인 장소·지인 저장 목록·타인 프로필·핀에는 같은 서버 열람 규칙이 적용된다. 관계 상태는 `SELF`, `NONE`, `REQUESTED`, `FOLLOWING`처럼 UI가 버튼 상태로 해석할 값으로 제한한다. 정책상 노출할 수 없는 대상은 `404`, 프로필 존재는 볼 수 있지만 관계 목록을 열 수 없는 경우에는 `403`을 사용한다. 읽기·집계·정렬·페이지 자르기 전에 정책 적용 대상을 확정한다. [피드 정책 초안](../../plasurf-docs/policies/drafts/feed.md) · [알림 기능 초안](../../plasurf-docs/features/drafts/notification.md) · [권한 정책](../../plasurf-docs/policies/access-control.md)

## 인증, 가입, 미디어

- 카카오 시작은 `GET /auth/kakao/authorize`로 브라우저를 이동시킨다. 콜백 성공 후 `POST /auth/token/refresh`로 Access를 얻고, `GET /me`의 `status`로 가입과 회원 흐름을 분기한다. 기존 `GET /usernames/availability`와 `POST /me/onboarding`을 연결하고, 로그아웃은 `POST /auth/logout`을 쓴다. API 호스트의 Refresh 쿠키와 기존 세션 규약을 적용한다. [계정·인증 계약](../../plasurf-docs/api/account-auth.md) · [서비스 도메인과 쿠키](../../plasurf-docs/decisions/0037-service-domains-and-cookies.md)
- 현재 가입 화면의 이메일 인증과 버전 동의를 유지하려면 `GET /me/onboarding-requirements`, `POST /me/email-challenges`, `POST /me/email-verifications`를 추가한다. 가입 요건에는 약관 키·버전·제목·본문 링크와 필수 여부가 들어간다. 인증 결과는 현재 가입 계정과 이메일에 묶고, 가입 완료 트랜잭션에서 서버가 유효성과 제출 버전을 검사한 뒤 소비한다. 현재 `/me/onboarding` 본문은 username과 선택 nickname이므로 이메일 확인·필수 약관을 기존 클라이언트에도 의무화한다면 계약 전환이 필요하다. [현재 가입 화면](../src/features/auth/components/auth.tsx) · [계정·인증 계약](../../plasurf-docs/api/account-auth.md#post-meonboarding)
- 사진은 신규 `POST /media-uploads`와 `GET /media-uploads/{uploadId}`로 받는다. 생성 응답은 `201`과 업로드 ID·상태를 반환한다. 처리 완료 상태에서만 `mediaId`를 제공하고, 앱은 프로필의 `photoId`나 리뷰의 `photoIds`로 연결한다. 서버가 파일 형식·크기·소유권·처리 완료·첨부 개수를 검증하며 웹은 부모 리소스가 준 조회용 URL을 사용한다. 업로드·검사·변환 중에 기존 리뷰나 프로필 사진을 변경하지 않는다. 미연결 파일 만료와 권한 변경 후 이미지 URL의 접근 정책은 미디어 계약에서 정한다. [리뷰 작성기](../src/features/reviews/use-review-composer.ts) · [프로필 편집기](../src/features/profiles/components/profile-editor.tsx) · [미디어 설계](../../plasurf-api/docs/engineering/media.md)

## 계약 적용 기준

- 새 회원 데이터 경로는 `ACTIVE` + Bearer를 기본으로 한다. 가입 전용 경로만 `ONBOARDING`을 허용한다. 예외·정확한 오류 코드는 기능 계약에 기록한다. 기존 공통 응답인 `application/problem+json`, `X-Request-Id`, 인증 응답 `no-store`, UUID·UTC·대문자 열거 값을 따른다.
- 일반 목록은 `{ items, nextCursor }`, 기본 24개·최대 50개를 사용한다. 커서는 정렬·정규화한 필터·조회 출처가 같은 요청에서만 유효하다. 정렬의 마지막 키에 고유 키를 쓰고 페이지마다 현재 권한을 다시 검사한다. 핀은 기존 내 지도 핀의 기본 100·최대 300을 출발점으로 삼아 범위와 비용을 기능 계약에서 정한다. 웹은 필요한 페이지만 추가 조회한다.
- 개인 요약이 있는 Query 키는 계정과 프로필을 포함한다. 계정 전환 시 취소·제거하고, 저장이나 관계를 바꾼 뒤 관련 목록·핀·집계·추천·피드를 갱신한다. 검색·추천처럼 상태 변경으로 정렬이나 포함 여부까지 달라지는 목록은 첫 페이지를 다시 조회한다. 사진과 지도는 같은 검색 조건을 공유하고 쿼리 결과가 없는 경우와 서버 오류를 구분한다. [웹 쿼리 키](../src/shared/query/keys.ts) · [공용 오류 규약](../../plasurf-docs/api/errors.md)

## 제품 확인이 필요한 정책

| 쟁점 | 설계에 미치는 영향 |
| --- | --- |
| 장소 리뷰와 게시글의 피드 노출 | 확정 권한 문서는 장소에 연결되는 `PLACE_FEEDS`를 다룬다. 웹 프로토타입에서는 장소별 대표 리뷰와 장소에 연결된 게시글을 함께 표시한다. 운영 계약을 확정할 때는 두 콘텐츠의 공개 범위와 조회 정책을 각각 검증한다. |
| 리뷰 작성 시 방문 상태, 리뷰 한도 | 실제 계약은 첫 리뷰 작성 때 명시하지 않은 상태를 `VISITED`로 바꾸고 리뷰는 500자까지 받는다. 목 화면·초안은 방문 상태를 독립으로 두고 2,000자를 받는다. 실제 연동의 첫 단계는 서버 계약을 적용한다. 리뷰 확대 단계에서 어느 규칙을 채택할지 정하고 행위를 바꾸는 기존 경로는 버전 전환을 검토한다. |
| 공개 기본값과 차단 | 확정 권한 정책과 새 초안은 기본 공개 범위와 차단 효과가 다르다. 타인 데이터와 사진을 켜기 전에 이를 정한다. 기존 기록을 소급해 공개하는 필드 기본값은 두지 않고 기존 기록의 공개 전환 규칙을 명시한다. |
| 저장 회원 수와 팔로워·팔로잉 수 | 초안은 뷰어와 무관한 전체 집계를 요구하고, 확정 권한 정책은 간접 노출을 제한한다. 초기안은 장소 저장 수를 현재 뷰어가 볼 수 있는 저장의 고유 회원 수 `visibleSavedMemberCount`로 계산한다. 운영에서 전체 저장 수를 허용하면 목적과 공개 조건을 따로 정한다. 프로필의 관계 수도 프로필별 실관계 총계와 열람 가능 목록 수를 별개로 취급하고 총계 자체의 노출 조건을 확정한다. |
| 장소 운영 원천 | 현재 원장 계약은 상권정보 적재를 기준으로 한다. 사진·소개·영업 상태·태그의 등록 권한과 적용 범위, 카테고리 검색, 추천 후보·탐색 모음 운영은 각각 승인할 데이터 공급이 필요하다. |
| 가입 요건과 파일 한도 | 가입 화면의 이메일·약관 요구를 운영 출시 범위에서 확인한다. 미디어는 화면 기준 10MB와 현행 설계의 15MB·파일 형식 목록이 다르므로 서버 계약에서 용도별 지원 형식과 한도를 확정한다. |

[확정 권한 정책](../../plasurf-docs/policies/access-control.md) · [공용 장소 기록 초안](../../plasurf-docs/policies/drafts/place-records.md) · [공용 프로필 초안](../../plasurf-docs/policies/drafts/profile.md) · [장소 적재 결정](../../plasurf-docs/decisions/0014-place-source-and-categories.md)

## 연동 순서와 검증 기준

1. 기존 인증·계정·장소 검색·상세·기록·내 저장 지도부터 연결한다. `q`, `primaryCategory`, `savedAt`, `status`, 별점의 DTO 변환을 웹 API 경계에서 처리한다. 검색 → 저장 → 재로그인 → 저장 목록으로 이어지는 흐름과 기존 클라이언트의 필터 기본값을 확인한다. 후속 기능은 기능별 계약을 공용 문서에서 확정한 뒤 구현한다.
2. 장소 사진·소개, 탐색 모음, 카테고리·지도 조건, 내 전체·기록 필터와 집계를 연결한다. 2페이지가 넘는 데이터에서 리스트와 뷰포트의 조건이 일치하고, 필터 대표 사진이 실제 첫 항목과 같은지 확인한다. 추천 후보가 비어 있으면 빈 결과를 화면에 전달한다.
3. 미디어·프로필·관계·공개 기록을 연결하고 지인 탐색·피드·추천·알림에 같은 데이터를 공급한다. 다른 사람의 메모, 권한 밖 기록의 썸네일·핀·개수와 삭제된 사진이 응답에 섞이지 않는지 확인한다. 저장 해제·리뷰 삭제·팔로우 요청을 반복해도 동일 상태로 수렴하고 이벤트가 중복되지 않아야 한다.
4. 서버 OpenAPI와 공용 계약을 대조하고 웹의 운영 타입과 MSW 응답을 같은 계약에 맞춘다. 탐색이나 타인 프로필 카드 24개를 열어 카드별 지인 목록·대표 기록 요청 없이 첫 페이지가 그려지는지 확인한다.
