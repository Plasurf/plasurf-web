# 개발 규칙

브랜치, 커밋 메시지, PR과 커밋 전 확인은 [작업 규칙](../CONTRIBUTING.md)에 있다. 이 문서는 코드와 스타일 규칙이다.

## 코드

- 데이터는 `lib/data` 함수로만 읽고 쓴다. 화면에서 `lib/mock`을 가져오지 않는다. [구조](architecture.md)
- 쿼리 키는 `shared/query/keys.ts`의 `keys`로만 만든다.
- 글자 수는 `textLength`, 입력 정리는 `normalizeText`를 쓴다. `length`·`maxLength`로 정책 한도를 검사하지 않는다.
- 한도 숫자(10장, 2,000자 등)는 데이터 계층의 상수(`MAX_…`)를 쓴다. Mock 저장소도 같다. "…자 이하로 입력해 주세요." 문구는 `tooLongMessage`로 만든다.
- 장소·게시글·프로필 경로는 `shared/routes.ts`의 `routes`로 만든다. 경로 문자열을 직접 쓰지 않는다.
- 날짜는 `formatDate`/`formatMonthDay`, 클립보드는 `useCopyText`, 탭은 `TabList`를 쓴다.
- 오류는 `isDataError(error, kind)`로 분기한다. 화면에 보여줄 문장은 `DataError.message`를 쓴다.
- 주석은 영어로, 왜 그렇게 하는지를 쓴다. 정책을 따르는 코드에는 정책 절 이름을 적는다(예: `policy: 대표 리뷰`).
- 사용자에게 보이는 문구는 한국어 존댓말 해요체로 쓴다.
- ESLint 경고도 남기지 않는다. 규칙을 끄려면 이유를 설정 파일에 적는다. [결정 0005](decisions/0005-eslint-and-img.md)

## 스타일

[CSS 작성 규칙](design/css.md)을 따른다. 요약하면:

- 새 스타일은 컴포넌트 옆 CSS 모듈에 쓰고, 전역 CSS에는 새 규칙을 더하지 않는다.
- 색·모서리는 토큰([기초 값](design/foundations.md))만, 글자 크기는 정한 `rem` 단계만, 화면 너비 기준은 다섯 가지만 쓴다.
- 공용 요소는 [공용 컴포넌트](design/components.md)에 있는 것을 먼저 쓴다.
- 화면을 바꾸면 데스크톱·모바일과 너비 기준 앞뒤에서 확인한다.
