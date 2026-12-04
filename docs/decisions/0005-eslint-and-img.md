# 0005. ESLint는 Next 권장 규칙을 쓰고 `<img>`를 허용한다

- 상태: 채택
- 날짜: 2026-12-04

## 배경

Next 16부터 `next lint`가 없어져 아무 정적 검사도 돌지 않았다. 훅 의존성 누락, 효과 안의 동기 setState 같은 문제를 사람이 보고 찾아야 했다.

## 결정

- ESLint 9 + `eslint-config-next`(core-web-vitals, typescript)를 쓰고 `pnpm lint`로 실행한다.
- 처음 나온 훅 규칙 오류는 규칙을 끄지 않고 코드를 고쳤다(파생 값 계산, `key`로 상태 초기화, 렌더 중 ref 읽기 제거).
- `@next/next/no-img-element`는 끈다. 사진이 크기를 알 수 없는 data URL과 저장된 예시 이미지라 `next/image`의 최적화를 쓸 수 없다.
- 미사용 변수 규칙은 `_`로 시작하는 이름(일부러 버리는 값)을 허용한다.
- 경고도 남기지 않는 것을 기준으로 한다.

## 결과

- 커밋 전 검사에 lint가 들어갔다. 다른 라이브러리는 추가하지 않았다.
- 운영에서 사진을 서버 URL로 주게 되면 `next/image` 사용을 다시 검토한다.

## 검토한 대안

- **Biome 등 다른 도구**: Next와 React 훅 규칙의 공식 지원이 있는 ESLint를 택했다.
