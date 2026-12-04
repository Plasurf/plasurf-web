# 공용 컴포넌트와 패턴

여러 화면에서 같은 모양으로 쓰는 요소다. 새 화면은 먼저 여기 있는 것을 쓰고, 새 패턴이 필요하면 이 문서에 추가한다. 색·크기 값은 [기초 값](foundations.md)을 따른다.

## 버튼과 링크

| 종류 | 클래스 | 모양 | 쓰임 |
|---|---|---|---|
| 주 버튼 | `.button` | `--accent` 바탕, 흰 글자, 높이 43px, `--radius-md` | 화면당 가장 중요한 동작 하나(리뷰 쓰기, 공유하기, 가입) |
| 보조 버튼 | `.button.secondary` | 흰 바탕, `--line` 테두리, `--gray-700` 글자 | 취소, 이전, 두 번째 동작 |
| 저장된 상태 | `.button.secondary.is-saved` | `--accent-soft` 바탕, `--accent` 글자 | 켜진 상태를 보여주는 토글 |
| 아이콘 버튼 | `.icon-button` | 36px 원형, `--muted` 아이콘, 호버 시 `--surface` | 닫기, 메뉴(⋯), 도구 |
| 글자 링크 | `.text-link` | `--accent` 글자, 호버 시 밑줄 | 모두 보기, 다시 시도, 이 근처 둘러보기 |
| 위험한 동작 | `.action-danger` (메뉴 안) | `--red` 글자 | 신고, 차단, 삭제 |

- 버튼 이름은 동작을 쓴다("저장", "신고하기"). "확인"만 쓰지 않는다.
- 처리 중에는 버튼을 비활성화하고 이름을 "처리 중…", "가입 중…"처럼 바꾼다.
- 아이콘만 있는 버튼은 `aria-label`과 `title`을 붙인다.

## 배지

| 배지 | 컴포넌트 | 모양 |
|---|---|---|
| 휴업·폐업 | `BusinessStatusBadge` | 11px 글자, `--radius-sm`. 휴업은 `--amber-soft`·`--amber-ink`, 폐업은 회색. 영업 중이면 표시하지 않음 |
| 노출 제한 | `RestrictedBadge` | `--red-soft` 바탕, `--red` 글자, 눈 가림 아이콘. 작성자에게만 |
| NEW·HOT·OPEN | 지도 핀 위 `markerBadge`, 카드 칩 | 검정 바탕 흰 글자의 작은 이름표 |
| 읽지 않은 알림 수 | `UnreadBadge` | 알림 아이콘 오른쪽 위 `--accent` 원, 10개부터 `9+` |

## 모달과 패널

`Modal`([components.tsx](../../src/shared/ui/components.tsx))은 브라우저의 `<dialog>`를 쓴다. 포커스 가두기와 Esc 닫기를 브라우저가 처리한다.

| 형태 | 옵션 | 쓰임 |
|---|---|---|
| 기본 | — | 확인창, 짧은 폼(메모, 신고) |
| 넓게 | `wide` | 리뷰 전체 보기, 체험 안내 |
| 옆 패널 | `side` | 알림, 검색 |

- 제목은 무엇에 대한 창인지 쓴다("리뷰를 삭제할까요?", "신고하기").
- 되돌릴 수 없는 동작(저장 해제, 리뷰 삭제, 차단, 로그아웃)은 확인창을 거친다. 확인창에는 결과를 한 문장으로 적고, 버튼은 취소(보조)와 동작(주 또는 위험)을 둔다.
- 처리 중에는 바깥을 눌러도 닫히지 않게 한다.

## 탭

`TabList`([tabs.tsx](../../src/shared/ui/tabs.tsx))를 쓴다. 키보드로 ←·→·Home·End 이동, 탭 하나만 Tab 순서에 들어간다. 선택된 탭은 글자를 `--accent`로 바꾸고 2px `--accent` 밑줄을 둔다.

## 장소 카드

| 카드 | 위치 | 구성 |
|---|---|---|
| 탐색 카드 | [explore-place-card](../../src/features/explore/components/explore-place-card.tsx) | 4:5 사진 위에 이름·카테고리(위), 주소·저장 수(아래), 오른쪽 위 저장 버튼, 저장한 지인 사진(최대 3) |
| 프로필 카드 | [profile-place-card](../../src/features/profiles/components/profile-place-card.tsx) | 3:4 사진 위에 아이콘·이름·카테고리·주소, 리뷰 글·별점·날짜. 마우스를 올리면 정보를 숨기고 사진을 보여줌 |
| 지도 카드 | [map-place-card](../../src/features/home/components/map-place-card.tsx) | 추천 이유를 앞세운 미리보기. 데스크톱은 지도 왼쪽 아래, 모바일은 하단 고정 |

- 사진 위 글자는 흰색, 위아래 그라데이션 위에 둔다.
- 카드 전체가 링크이고, 카드 안의 저장 버튼·지인 사진은 따로 눌린다.

## 아바타

`Avatar`는 34px 원형(큰 크기 `large`). 사진이 없으면 이름 첫 글자를 보여주고, 바탕색은 `index`에 따라 네 가지(`avatar-0`~`3`) 중 하나다. 프로필 사진은 `ProfilePhoto`를 쓴다.

## 상태 화면

| 상태 | 컴포넌트·패턴 | 문구 예 |
|---|---|---|
| 불러오는 중 | `Loading` (스피너 + 문구) | "장소를 불러오고 있어요" |
| 비어 있음 | `EmptyState` (아이콘, 제목, 설명, 동작 하나) | "아직 지인의 리뷰가 없어요." |
| 실패 | 그 영역 안에 메시지 + **다시 시도** 글자 링크 | "검색 결과를 불러오지 못했어요." |
| 권한 없음 | `EmptyState` 형태의 설명 | "비공개 프로필이에요" |

- 목록 하나가 실패해도 그 영역에만 오류를 보여준다. 화면 전체를 가리지 않는다.
- 문구는 해요체로, 사용자가 할 수 있는 다음 행동을 함께 적는다.

## 알림 메시지(토스트)

`useUIStore`의 `notify(message, isError?)`로 띄운다. 화면 아래에 잠시 보였다 사라진다. 성공은 "~했어요", 실패는 `DataError.message`를 그대로 보여준다.

## 입력 요소

- `.form-field` 안에 이름, 입력, 안내(`small`)를 둔다. 입력은 `--line-strong` 테두리, `--radius-md`.
- 글자 수가 정해진 입력은 `현재 / 최대` 카운터를 두고, `textLength`로 센다. 넘으면 카운터와 안내를 `--red`로 바꾸고 저장 버튼을 막는다.
- 오류 문장은 `.field-error`(`role="alert"`)로 입력 아래에 둔다.

## 지도 마커

[place-marker.tsx](../../src/features/places/components/place-marker.tsx), [map-canvas.module.css](../../src/features/places/components/map-canvas.module.css)

| 마커 | 모양 |
|---|---|
| 기본 핀 | 44px 핀 안에 장소 아이콘(대표 카테고리, 프로필 지도에서는 고른 저장 아이콘). 아이콘은 `--accent` |
| 내가 저장한 장소 | 핀에 작은 북마크 표시 |
| NEW·HOT·OPEN | 핀 위에 이름표 배지 |
| 축소한 지도 | 11px 검정 점. 배지 있는 장소는 13px 둥근 사각형(`--radius-sm`) |
| 선택한 장소 | 앞으로 올라오고 강조. 축소한 지도에서는 점 모양 유지 |

## 사진 선택과 미리보기

리뷰·게시글 작성기는 `ComposerMedia`와 `useComposerMedia`를 함께 쓴다. 고르거나 끌어다 놓은 사진은 바로 올라가 미리보기에 나오고, 넘겨 보거나 삭제할 수 있다. 사진 없이 글만 쓰는 상태도 지원한다.
