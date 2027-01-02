# 배포

회원 웹은 Cloud Run 서비스 `plasurf-web`(`asia-northeast3`)으로 운영한다. 이미지 빌드와 운영 배포는 별도의 워크플로로 실행한다. 기준은 `plasurf-docs`의 `infrastructure/operations.md`(배포와 롤백), 인프라 정의는 `plasurf-infra`의 Terraform이다.

## 흐름

| 단계 | 워크플로 | 내용 |
|---|---|---|
| 이미지 빌드 | `.github/workflows/image.yml` | `main` push의 CI가 통과하면 그 커밋으로 이미지를 빌드한다. 저장소의 `web:<전체 커밋 SHA>`로 올린다. 이미지 digest는 커밋 상태 `image`에 기록한다. 같은 태그가 이미 있으면 다시 빌드하지 않는다. |
| 배포 요청 | 태그 `vX.Y.Z` push | 태그 생성 담당자가 `main`에 포함된 커밋에 태그를 만든다. |
| 확인 | `.github/workflows/deploy.yml`의 `verify` | 태그 형식과 커밋의 `main` 포함 여부를 확인한다. 개인정보 처리방침이 자리표시 문서(`src/content/privacy`의 첫 줄 표식)로 남아 있으면 중단한다. 그 커밋의 `main` CI 통과와 Image 워크플로가 기록한 digest도 확인한다. 하나라도 확인되지 않으면 중단한다. 실행 요약에는 커밋, digest, DB 변경(없음), 직전 운영 배포가 나온다. |
| 승인 | `deploy` 작업의 `production` 환경 | 필수 승인자 한 명이 실행 요약을 보고 승인한다. |
| 배포 | `deploy` | 저장소 태그가 기록된 digest를 가리키는지 다시 확인한다. 그다음 `plasurf-web`의 이미지를 `web@<digest>`로 바꾸고, 트래픽을 새 리비전으로 옮긴다. 실행 요약에 새 리비전과 롤백 대상 리비전이 나온다. |

새 이미지를 빌드하는 단계는 배포에 없다. 운영에는 `main`에서 검사를 통과해 이미 올라간 이미지만 나간다. `NEXT_PUBLIC_*` 값은 빌드할 때 번들에 들어가므로 이미지는 운영 값으로 빌드한다. `NEXT_PUBLIC_API_BASE_URL`이 비어 있으면 가짜 서버가 들어가므로 이미지 빌드를 중단한다.

`main`의 CI 실행은 새 커밋이 와도 취소하지 않는다. 취소되면 그 커밋의 이미지가 생기지 않는다.

## 롤백

이전 정상 리비전으로 트래픽을 옮긴다. 배포 실행 요약에 명령이 나온다.

```sh
gcloud run services update-traffic plasurf-web --region asia-northeast3 --to-revisions <이전 리비전>=100
```

다음 배포는 트래픽을 다시 최신 리비전으로 옮긴다.

## 로컬에서 이미지 확인

```sh
docker build -t plasurf-web --build-arg NEXT_PUBLIC_KAKAO_MAP_APP_KEY=<키> .
docker run --rm -p 8080:8080 plasurf-web
```

`NEXT_PUBLIC_API_BASE_URL`을 넘기지 않으면 가짜 서버로 빌드된다. 컨테이너는 `PORT`(기본 8080)에서 `0.0.0.0`으로 연다.

## 필요한 설정

공개 저장소라 프로젝트 ID가 로그에 찍히지 않게 한다. 저장소 주소는 secret으로 받고, 작업 시작 때 프로젝트 ID를 가린다.

| 종류 | 이름 | 값 |
|---|---|---|
| Actions 변수 | `GCP_IMAGE_PUSH` | `true`이면 Image 워크플로가 돈다. GCP 연결 전에는 두지 않는다. |
| Actions 변수 | `WEB_API_BASE_URL` | 회원 API 주소(`https://api.plasurf.com/api/v1`) |
| Actions secret | `GCP_WORKLOAD_IDENTITY_PROVIDER` | Workload Identity provider 리소스 이름 |
| Actions secret | `GCP_IMAGE_REPOSITORY` | `asia-northeast3-docker.pkg.dev/<프로젝트>/plasurf-images` |
| Actions secret | `GCP_IMAGE_PUSH_ACCOUNT` | 이미지 업로드 서비스 계정 |
| Actions secret | `GCP_DEPLOY_ACCOUNT` | 앱 배포 서비스 계정 |
| Actions secret | `KAKAO_MAP_APP_KEY` | 운영 이미지 빌드(Image 워크플로)에 넣는 키. CI의 e2e는 쓰지 않는다. 키의 허용 도메인에 `https://plasurf.com`을 등록한다. |
| 저장소 규칙 | `v*` 태그 | 지정된 담당자만 생성. 이동(non-fast-forward)과 삭제 금지 |
| 환경 | `production` | 필수 승인자로 운영 배포 담당자와 예비 승인자를 둔다. 자기 승인 방지는 끈다. 배포 브랜치·태그는 `v*`만 허용한다. |

GCP 쪽은 `plasurf-infra`에서 준비한다.

- 이미지 업로드 계정이 `Plasurf/plasurf-web/.github/workflows/image.yml@refs/heads/main`을 신뢰한다.
- 앱 배포 계정이 `deploy.yml`의 `production` 환경 작업만 신뢰한다. 이 계정은 `plasurf-web` 서비스를 갱신하고, 런타임 계정으로 실행하고, 이미지 저장소를 읽을 수 있다.
- Terraform이 `plasurf-web`의 이미지를 되돌리지 않는다. 이미지 버전은 배포 워크플로가 관리한다.

워크플로 파일 이름을 바꾸면 `plasurf-infra`의 허용 목록도 바꾼다.
