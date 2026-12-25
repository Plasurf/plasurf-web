# Plasurf Web

**Plasurf**는 가고 싶은 곳과 다녀온 곳을 모으고, 믿을 만한 지인의 취향을 따라 새로운 장소를 찾는 서비스입니다. 별점 많은 낯선 리뷰보다 내가 아는 사람이 저장하고 남긴 기록에서 다음에 갈 곳을 고릅니다.

이 저장소는 Plasurf의 회원용 웹입니다. 운영 서버 없이 브라우저 안의 모의 데이터로 모든 흐름을 체험할 수 있는 프로토타입입니다.

## 주요 기능

- **장소 모으기:** 마음에 드는 장소를 저장하고 "가고 싶은 곳", "다녀온 곳"으로 나눠 기록합니다. 나만 보는 메모와 공개 리뷰·사진 게시글을 남길 수 있습니다.
- **지인 피드:** 팔로우한 사람들의 리뷰와 게시글을 한 피드에서 봅니다.
- **지인 지도:** 지인이 저장한 장소를 지도에서 확인합니다. 새로 기록된 곳(NEW), 이번 주 인기 있는 곳(HOT), 최근 문을 연 곳(OPEN)을 골라 볼 수 있습니다.
- **탐색:** 아직 저장하지 않은 인기 장소를 추천받고, 카페·음식점·쇼핑처럼 유형별로 둘러보거나 이름으로 찾습니다.
- **프로필:** 공개·비공개 프로필, 팔로우 요청과 승인, 한 계정에서 여러 프로필을 나눠 쓰는 기능을 지원합니다.

## 화면

### 홈

팔로우한 사람들의 리뷰와 게시글을 피드로 보고, 지도에서는 지인이 저장한 장소를 NEW·HOT·OPEN으로 골라 봅니다.

| 지인 피드 | 지인 지도 | HOT 장소 미리보기 | 알림 |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/screens/home-feed.jpg" alt="지인 피드" width="200"> | <img src="docs/images/screens/home-map.jpg" alt="지인 지도" width="200"> | <img src="docs/images/screens/home-map-card.jpg" alt="HOT 장소 미리보기" width="200"> | <img src="docs/images/screens/notifications.jpg" alt="알림" width="200"> |

### 탐색

아직 저장하지 않은 인기 장소를 추천받고, 유형별로 둘러보거나 이름으로 찾습니다. 로그인하지 않아도 유형별 둘러보기와 검색을 할 수 있습니다.

| 탐색 첫 화면 | 유형별 장소 | 이름 검색 | 비회원 탐색 |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/screens/explore.jpg" alt="탐색 첫 화면" width="200"> | <img src="docs/images/screens/explore-type.jpg" alt="유형별 장소" width="200"> | <img src="docs/images/screens/explore-search.jpg" alt="이름 검색" width="200"> | <img src="docs/images/screens/guest-explore.jpg" alt="비회원 탐색" width="200"> |

### 장소

장소 정보와 지인의 리뷰를 보고, 방문 상태를 표시하거나 사진과 함께 리뷰를 남깁니다.

| 장소 상세 | 지인의 리뷰 | 방문 표시 | 리뷰 작성 |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/screens/place.jpg" alt="장소 상세" width="200"> | <img src="docs/images/screens/place-reviews.jpg" alt="지인의 리뷰" width="200"> | <img src="docs/images/screens/place-visit.jpg" alt="방문 표시" width="200"> | <img src="docs/images/screens/place-review.jpg" alt="리뷰 작성" width="200"> |

### 프로필

내가 모은 장소를 상태별로 모아 보고, 다른 회원을 팔로우합니다. 비공개 프로필은 승인된 사람만 볼 수 있고, 한 계정에서 여러 프로필을 나눠 쓸 수 있습니다.

| 내 프로필 | 다른 회원 프로필 | 비공개 프로필 | 프로필 전환 |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/screens/profile.jpg" alt="내 프로필" width="200"> | <img src="docs/images/screens/other-profile.jpg" alt="다른 회원 프로필" width="200"> | <img src="docs/images/screens/private-profile.jpg" alt="비공개 프로필" width="200"> | <img src="docs/images/screens/profile-switch.jpg" alt="프로필 전환" width="200"> |

### 시작하기

이메일 또는 소셜 계정으로 가입하고 로그인합니다.

| 로그인 | 이메일 가입 |
|:---:|:---:|
| <img src="docs/images/screens/login.jpg" alt="로그인" width="200"> | <img src="docs/images/screens/signup.jpg" alt="이메일 가입" width="200"> |

화면 속 장소 이름과 회원은 가상의 예시이고, 사진은 Unsplash 이미지입니다([ASSETS.md](ASSETS.md)).

## 실행해 보기

Node.js 22.12 이상과 pnpm이 필요합니다.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

<http://127.0.0.1:3000>을 열면 데모 계정으로 바로 둘러볼 수 있습니다. 지도를 보려면 카카오맵 JavaScript 키가 필요합니다.

기술 구성, 지도 키 설정, 개발용 Mock 패널, 테스트와 설계 문서는 [개발 안내](docs/README.md)에 정리했습니다.
