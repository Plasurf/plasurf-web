# 테스트

## 실행

```sh
pnpm typecheck          # 타입 검사
pnpm lint               # ESLint
pnpm test               # 단위·통합 테스트 (Node 내장 테스트 러너 + tsx)
pnpm build              # 프로덕션 빌드
pnpm test:e2e:install   # 최초 한 번: Playwright용 Chromium 설치
pnpm test:e2e           # 빌드 결과를 localhost:3000에서 띄워 브라우저 흐름 검증(개발 서버를 먼저 끈다)
```

커밋 전에는 위 순서대로 모두 통과시킨다. e2e는 `pnpm build`가 끝난 뒤 실행한다.

## CI

`main`으로 가는 PR과 `main` push마다 GitHub Actions(`.github/workflows/ci.yml`)가 아래 작업을 돌린다. 세 작업 모두 `main`에 합치기 위한 필수 검사다.

| 작업 | 내용 |
|---|---|
| `Co-Authored-By 검사` | PR의 커밋에 Claude 이름이나 Anthropic 주소의 `Co-Authored-By` 줄이 있으면 실패([작업 규칙](../CONTRIBUTING.md#커밋-메시지)). PR에서만 돈다 |
| `check` | `build` → `typecheck` → `lint` → `test`(빌드가 `next-env.d.ts`가 가져오는 경로 타입을 만들므로 먼저) |
| `e2e` | Playwright Chromium 설치 → `build` → `test:e2e`. 실패하면 `test-results/`(스크린샷·trace)를 7일 보관 |

가짜 서버로 돈다(`NEXT_PUBLIC_API_BASE_URL` 없음). CI의 e2e에는 카카오 키를 넣지 않아 지도 e2e는 건너뛴다. GitHub 실행기에서는 카카오 지도 SDK가 자주 불러와지지 않아 같은 코드에서도 지도 테스트가 시간 초과로 실패했기 때문이다. 지도 e2e는 로컬에서 확인한다. e2e는 로컬과 CI 모두 `http://localhost:3000`에서 빌드 결과를 띄운다. 로컬에서는 카카오 키가 이 주소를 허용하므로 지도 e2e까지 돈다(`PLAYWRIGHT_HOST`, `PLAYWRIGHT_PORT`로 바꿀 수 있다). 3000 포트를 개발 서버가 쓰고 있으면 `pnpm test:e2e`가 시작 전에 끄라고 안내하고 멈춘다. 키가 없거나 허용하지 않는 주소면 홈 지도 e2e는 건너뛴다.

`main` push의 CI가 통과하면 Image 워크플로가 운영 이미지를 만든다([배포](deployment.md)).

## 무엇을 어디서 검증하나

| 종류 | 위치 | 대상 |
|---|---|---|
| 저장소 규칙 | `tests/mock-api.test.ts`, `relationships.test.ts`, `profiles.test.ts` | 정책 규칙: 공개 범위, 리뷰 ID·제한 유지, 가입 코드 한도, 팔로우 요청·차단, 신고 버전, 알림 읽음, 사진 형식, 입력 길이 |
| 순수 함수 | `feed-order`, `home-map-places`, `map-area`, `review-draft`, `pagination` | 피드 순서, 홈 지도 배치·NEW 판단, 지도 영역 계산, 임시 글, 커서 페이지 |
| 상태 관리 | `tests/state-and-http.test.ts` | 데이터 클라이언트의 오류 종류, Query 중복 조회 공유, 갱신 범위(`AFFECTED_BY`), 계정 전환 시 캐시 제거와 늦은 응답 차단, UI store 분리 |
| 사용자 흐름 | `tests/e2e/flows.spec.ts` | 저장·메모·리뷰·게시글, 프로필 필터와 편집, 팔로우·요청·차단·신고, 알림, 가입과 재로그인, 비회원 열람, 모바일 배치, 목록 오류 격리 |
| 지도 시작 위치 | `tests/e2e/map-start.spec.ts` | 홈 지도 기본 위치(서울시청 레벨 5), 검색 지도의 시작 순서(링크 → 이 탭의 홈 지도 화면 → 서울시청)와 처음 검색 범위. 예시 핀을 누르는 지도 테스트는 `map-helpers.ts`의 `startOverSamplePlaces`로 성수 일대에서 시작한다 |
| 현재 위치 | `tests/e2e/location-consent.spec.ts` | 지도 진입 때 위치를 묻지 않음, 비회원 로그인 안내, 동의 뒤 위치 요청, 약관 버전 변경, 약관 없음, 계정 설정 철회(지도 테스트라 카카오 허용 주소에서만 돎) |
| 최근 바뀐 흐름 | `tests/e2e/recent-flows.spec.ts` | 가입 단계와 뒤로 가기, 가입 중 둘러보기와 가입 뒤 복귀, 홈 지도 위치·카드·피드 유지, 작성기를 연 곳으로 돌아가기, 게시글 작성 키 오류 뒤 새 키 |

정책 규칙은 저장소 단위 테스트로 빠짐없이 확인하고, e2e는 화면에서 사용자가 겪는 흐름만 확인한다. 같은 규칙을 두 곳에서 세세하게 반복하지 않는다.

## 단위 테스트 쓰는 법

- 저장소는 메모리 `Storage`로 만든다. 파일마다 `setup()` 도우미가 있다.

```ts
function setup() {
  const data = new Map<string, string>();
  return new MockEngine({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  });
}
```

- 저장소 메서드를 직접 부르고, 실패는 `code`로 확인한다: `assert.throws(() => store.follow("x"), { code: "NOT_FOUND" })`.
- 데이터 클라이언트(`lib/data`)를 거쳐야 하는 테스트는 `setMockEngine(engine)`으로 저장소를 지정하고 끝나면 `setMockEngine(undefined)`로 되돌린다.
- 시각에 따라 달라지는 판단(NEW·OPEN)은 `now`를 인자로 넘겨 고정한다.

## e2e 쓰는 법

- 각 테스트는 새 브라우저 컨텍스트에서 데모 계정으로 시작한다(저장소가 비어 있으면 초기 데이터).
- 데이터 준비는 화면 조작 대신 `window.__plasurfStore`로 한다.

```ts
await page.waitForFunction(() => !!window.__plasurfStore);
await page.evaluate(() => window.__plasurfStore!.updatePlaceRecord("p1", { memo: "기록만 남긴 장소" }));
await page.reload();
```

- 실패 화면은 `window.__plasurfFailures`나 `store.setFailure("영역.함수", kind)`로 함수 하나만 실패시켜 확인한다.
- 가입·다른 회원의 행동·노출 제한·시간처럼 Mock 패널로 만드는 상황은 같은 저장소 메서드(`startNewSignup`, `receiveFollow`, `setRestriction`, `shiftClock` 등)를 불러 준비한다. 패널 자체는 빌드 결과(e2e)에 나타나지 않는다.
- 저장소 호출에는 80ms 지연이 있다. 저장이 끝났는지 확인해야 하면(예: 새로고침 직전) 저장소 상태를 `waitForFunction`으로 기다린다.
- 요소는 역할·이름(`getByRole`, `getByLabel`)으로 찾는다. 클래스 이름은 레이아웃 확인처럼 꼭 필요할 때만 쓴다.

## 로컬에서 Chrome으로 e2e 돌리기

Playwright용 Chromium을 설치하지 않았다면 `PLAYWRIGHT_CHANNEL=chrome`으로 설치된 Chrome을 쓴다.

```sh
pnpm build && PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e
```

e2e는 빌드 결과를 3000 포트에서 직접 띄우고 끝나면 닫는다. 개발 서버를 재사용하거나 대신 종료하지 않으므로, 실행 전에 개발 서버를 끈다.
