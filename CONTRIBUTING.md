# 작업 규칙

제품 정책과 회원 API 계약의 원본은 비공개 저장소 `plasurf-docs`다. 구현하면서 원본과 다른 점이나 정해지지 않은 점을 찾으면 그 저장소에 이슈로 남긴다. 코드와 화면 규칙은 [개발 규칙](docs/conventions.md)에 있다.

## 브랜치와 PR

- `main`에서 브랜치를 만들고 PR로만 합친다. `main`에 직접 푸시할 수 없으며 관리자도 예외가 아니다.
- 브랜치 이름은 `type/내용`이다. 예: `fix/home-map-early-zoom`, `ci/production-deploy`
- CI(`check`, `e2e`, `Co-Authored-By 검사`)가 통과해야 합칠 수 있다. squash로 합치므로 `main`에는 PR 하나가 커밋 하나로 남는다. 합친 브랜치는 원격에서 자동으로 지워진다.
- PR 하나에 목적 하나를 담는다. 리팩토링과 기능 변경을 섞지 않는다. 본문에는 바꾼 이유, 확인한 것과 확인하지 못한 것을 적는다. 이슈가 있으면 `Closes #번호`로 잇는다.
- 운영 배포는 `vX.Y.Z` 태그로 한다. 태그와 승인 절차는 [배포](docs/deployment.md)에 있다.

## 커밋 메시지

한국어 `type(scope): 요약` 형식을 쓰고 PR 제목도 같게 쓴다. 배경은 [결정 0007](docs/decisions/0007-commit-history.md).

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
| `test` | 테스트만 추가·수정 |
| `docs` | 문서만 수정 |
| `ci` | GitHub Actions, 이미지 빌드·배포 |
| `chore` | 도구·설정·의존성 |

scope는 바뀐 영역이다: `map`, `explore`, `feed`, `home`, `place`, `profile`, `review`, `auth`, `relationships`, `safety`, `notifications`, `data`, `api`, `mock`, `query`, `ui`, `shell`, `design`, `mobile`. 여러 영역에 걸치면 `web`을 쓴다.

- 요약은 결과를 쓴다("~ 추가", "~ 수정", "~로 이전"). 본문은 필요할 때만 짧은 줄이나 `-` 목록으로 쓴다.
- 작은 조정을 여러 번 오간 커밋은 PR을 올리기 전에 최종 결과로 묶는다. 올린 뒤에는 강제 푸시하지 않고 squash 병합에 맡긴다.
- 이슈 번호는 요약 끝에 `(#번호)`로 붙인다.

`Co-Authored-By` 줄에 Claude 이름이나 Anthropic 주소를 넣지 않는다. AI 도구가 붙인 줄도 지운다. PR 본문에도 도구가 붙이는 생성 표시를 넣지 않는다. CI가 PR의 커밋을 검사한다.

## 커밋 전에

1. 바꾼 영역의 검사를 통과한다. 전체는 `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`다. [테스트](docs/testing.md)
2. 화면을 바꿨으면 데스크톱과 모바일(약 390px) 너비에서 직접 확인한다.
3. 다음 파일은 커밋하지 않는다.
   - `.env.local`(카카오 지도 키)
   - 개발 서버가 바꾼 `next-env.d.ts`: `git checkout -- next-env.d.ts`로 되돌린다.
   - 임시 테스트 설정과 확인용 스크립트

## 공개 저장소에서 지킬 것

커밋, 이슈, PR과 첨부한 로그가 모두 공개된다. 다음은 올리지 않는다.

- 키, 토큰과 실제 `.env` 파일. 카카오 JavaScript 키도 저장소에는 넣지 않고 Actions secret으로만 둔다.
- 실제 GCP 프로젝트 ID, 운영자 이메일, 회원의 개인정보
- 비공개 저장소 `plasurf-docs`의 문서 내용을 길게 옮긴 것. 경로나 절 이름으로 가리킨다.
- 아직 고치지 않은 보안 취약점의 재현 방법

비밀값을 올렸다면 커밋을 지우는 것으로 끝내지 않고 바로 폐기한 뒤 새로 발급한다.
