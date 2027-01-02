// The member API contract the web uses, written here by hand from the spec
// (plasurf-docs design/api: the API documents and openapi/member*.yaml).
// Spec checked against: plasurf-docs 08782de (2027-01-02).
//
// Only what the web calls or the fake server answers is here, under the
// spec's names. When the spec changes, compare it with this file and update
// both together (docs/data-layer.md, "API 계약"). The client (client.ts) and
// the fake server's routes (fake/router.ts) are both typed from `Contract`,
// so a mismatch between them fails the type check.

export type OAuthProvider = "kakao" | "naver" | "google";

export type LoginRequest = {
  email: string;
  password: string;
};

export type AccessSession = {
  accessToken: string;
  expiresAt: string;
  profileId: string;
};

export type MemberAccount = {
  id: string;
  email: string;
  defaultProfileId: string;
  profileId: string;
  linkedProviders: OAuthProvider[];
  hasPassword: boolean;
};

export type ProfileRef = {
  id: string;
  username: string;
  nickname: string | null;
  photo: MediaRef | null;
};

export type AccountProfile = ProfileRef & {
  isDefault: boolean;
};

export type MyProfile = ProfileView & {
  isDefault: boolean;
  restricted: boolean;
  visibility?: "public" | "private";
};

export type EmailRequest = {
  email: string;
};

export type LinkTokenRequest = {
  token: string;
};

export type SetPasswordRequest = {
  token: string;
  /** 앞뒤 공백을 보존하고 NFC 정규화 후 코드 포인트 10~128자를 검사한다. */
  password: string;
};

export type LinkStatus = {
  expiresAt: string;
};

export type EmailChallenge = {
  challengeId: string;
  expiresAt: string;
};

export type EmailVerificationRequest = {
  challengeId: string;
  code: string;
};

export type ConsentDocument = {
  code: string;
  version: string;
  /** 이 문서 버전의 표시 제목. */
  title: string;
  /**
   * 이 문서 버전의 원문을 보여 주는 회원 웹의 상대 경로 `/legal/{code}/{version}`.
   */
  documentUrl: string;
};

export type ConsentDocumentContent = {
  code: string;
  version: string;
  /** 이 문서 버전의 표시 제목. */
  title: string;
  /** 게시된 원문을 담은 Markdown 문자열. */
  content: string;
};

export type SignupSession = {
  expiresAt: string;
  signupMethod: "email" | "social";
  /** 사용자가 입력한 주소 중 확인 대기 중인 활성 코드나 가입에 사용할 수 있는 확인 결과의 주소다. 둘 다 없으면 null이다. */
  email: string | null;
  /** 가입에 사용할 수 있는 이메일 확인 결과가 있을 때 true다. 가입 세션을 시작할 때는 false다. */
  emailVerified: boolean;
  /** 확인 대기 중인 활성 코드. 코드가 없으면 null이다. */
  challenge: EmailChallenge | null;
  /** 서비스 이용약관(termsOfService), 개인정보 수집 및 이용(privacy) 순서로 가입에 필요한 두 문서를 반환한다. */
  requiredConsents: ConsentDocument[];
};

export type SignupCompleteRequest = {
  username: string;
  nickname?: string;
  /** 이메일 가입에서 필수. 소셜 가입에 보내면 400을 반환한다. 앞뒤 공백을 보존하고 NFC 정규화 후 코드 포인트 10~128자를 검사한다. */
  password?: string;
  /** 적용 중인 termsOfService와 privacy의 코드·버전을 각각 한 번 제출한다. 배열 순서는 비교하지 않는다. */
  consents: {
    code: string;
    version: string;
  }[];
};

/**
 * 계정의 현재 위치 이용 동의 상태 (member/location-consent.yaml).
 * document는 시행 중인 위치정보 이용약관(code: locationInformation)이며, 없으면 null이고 consented는 false다.
 * consented는 시행 중인 버전에 철회되지 않은 동의가 있는지를 나타낸다.
 */
export type LocationConsent =
  | { document: ConsentDocument; consented: true }
  | { document: ConsentDocument | null; consented: false };

export type LocationConsentRequest = {
  /** 회원이 확인한 위치정보 이용약관 버전. */
  version: string;
};

export type SignupResult = AccessSession & {
  accountId: string;
};

export type OAuthStartRequest = {
  /** 인증 뒤 돌아올 서비스 내부 경로. /로 시작하되 //로 시작하지 않고 역슬래시와 제어 문자가 없어야 한다. 쿼리 값으로 퍼센트 인코딩한 길이가 2,048자 이하여야 한다. */
  returnPath?: string;
};

export type OAuthStartResult = {
  authorizationUrl: string;
};

/** 정수로 해석하거나 변환하지 않고 받은 문자열을 돌려보낸다. */
export type ContentVersion = string;

export type Position = {
  latitude: number;
  longitude: number;
};

/** 장소에 저장된 행정구역 이름. 첫 적재에서 가져온 상권정보의 지역명도 포함할 수 있다. */
export type Region = {
  sido: string | null;
  sigungu: string | null;
  eupmyeondong: string | null;
};

export type PlaceCategory = {
  code: string;
  name: PlaceTaxonomyName;
  iconCode: string;
};

export type PlaceLabel = {
  code: string;
  name: PlaceTaxonomyName;
};

export type PublicPhoto = {
  /**
   * 발급부터 5분간 유효한 서명 URL. 사진 파일 응답에는 `Cache-Control: private, max-age=60`을 적용한다.
   */
  url: string;
};

/** 관리자가 작성한 장소 상세 소개. 소개가 없으면 null이다. */
export type PlaceDescription = string | null;

export type PlacePublicFields = {
  id: string;
  name: string;
  roadAddress: string | null;
  lotAddress: string | null;
  region: Region | null;
  position: Position;
  primaryCategory: PlaceCategory;
  businessStatus: "operating" | "temporarilyClosed" | "closed";
  photo: PublicPhoto | null;
};

export type PlaceViewer = {
  savedByMe: boolean;
  savedByFollowing: boolean;
  savedProfileCount: number;
  /** 현재 프로필이 이 장소에 남긴 방문 상태. 저장 여부와 기록의 공개 범위에 관계없이 현재 프로필의 상태만 반환하며, 방문 상태가 없으면 null이다. */
  visitStatus: VisitStatus;
};

export type PlaceDetailViewer = PlaceViewer & {
  followingSavedProfileCount: number;
  followingReviewCount: number;
};

export type PlaceSummary = PlacePublicFields & {
  viewer: PlaceViewer | null;
};

export type PlacePublicDetail = PlacePublicFields & {
  description: PlaceDescription;
  photos: PublicPhoto[];
  locationDetail: string | null;
  categories: PlaceCategory[];
  labels: PlaceLabel[];
};

export type PlaceDetail = {
  place: PlacePublicDetail;
  viewer: PlaceDetailViewer | null;
  myRecord: PlaceRecord | null;
};

export type PlacePage = {
  items: PlaceSummary[];
  nextCursor: string | null;
};

export type MapPlaces = {
  items: PlaceSummary[];
  truncated: boolean;
};

export type PlaceOptions = {
  categories: PlaceCategory[];
  savedPlaceIcons: {
    code: string;
    label: string;
  }[];
};

export type ProfilePage = {
  items: ProfileRef[];
  nextCursor: string | null;
};

export type MediaRef = {
  id: string;
  accessPath: string;
};

export type ReviewContent = {
  id: string;
  rating: number | null;
  text: string | null;
  photos: MediaRef[];
  createdAt: string;
  updatedAt: string;
  /** 작성자와 열람자에게 같은 리뷰 버전을 반환한다. 수정·삭제의 expectedReview와 신고에 사용한다. */
  version: ContentVersion;
};

export type OwnReview = ReviewContent & {
  restricted: boolean;
};

export type RepresentativeReview = ReviewContent & {
  author: ProfileRef;
  placeId: string;
};

export type RepresentativeReviewPage = {
  items: RepresentativeReview[];
  nextCursor: string | null;
};

export type PlaceRecord = {
  placeId: string;
  saved: boolean;
  savedPlaceIconCode: string | null;
  memo: string | null;
  visitStatus: VisitStatus;
  visibility: "public" | "closeFriends" | "private";
  representativeReview: OwnReview | null;
};

export type PlaceRecordPage = {
  items: {
    place: PlaceSummary;
    record: PlaceRecord;
  }[];
  nextCursor: string | null;
};

export type ReviewPatch = {
  rating?: number | null;
  text?: string | null;
  photoIds?: string[];
};

export type ExistingReviewVersion = {
  id: string;
  /** 조회한 리뷰의 version. 같은 리뷰의 신고에 쓰는 version과 동일하다. */
  version: ContentVersion;
};

export type RecordPatch = {
  saved?: boolean;
  savedPlaceIconCode?: string | null;
  memo?: string | null;
  visitStatus?: VisitStatus;
  visibility?: "public" | "closeFriends" | "private";
  representativeReview?: ReviewPatch | null;
  expectedReview?: ExistingReviewVersion | null;
};

/**
 * 원본 업로드 이후의 처리 오류. 전체 처리 시한을 넘기면 PROCESSING_FAILED를 반환한다.
 */
export type ImageErrorCode = "UNSUPPORTED_TYPE" | "TOO_LARGE" | "PROCESSING_FAILED";

/** JPEG·PNG·WebP 정지 이미지의 업로드를 발급한다. HEIC를 선택하면 기기에서 지원 형식으로 변환해 올리도록 안내한다. 서버는 업로드한 파일의 실제 형식, 20MiB 및 50,000,000픽셀 상한을 검사한다. 표시용 파일은 비율을 유지해 긴 변이 2,048px를 초과할 때만 축소하고, 투명도를 보존해 WebP 품질 82로 저장한다. */
export type MediaUploadRequest = {
  /** 실제로 전송할 파일의 MIME 타입. image/jpeg, image/png, image/webp를 허용한다. 지원하지 않는 문자열은 IMAGE_INVALID의 contentType 필드 오류 UNSUPPORTED_TYPE으로 처리한다. */
  contentType: string;
  sizeBytes: number;
};

export type UploadTarget = {
  method: "PUT";
  url: string;
  /** Sent as they are with the upload: the server signed both. */
  headers: {
    "Content-Type": "image/jpeg" | "image/png" | "image/webp";
    /** The least and most bytes, both allowed. */
    "x-goog-content-length-range": "1,20971520";
    [key: string]: string;
  };
  expiresAt: string;
};

export type MediaUpload = {
  mediaId: string;
  status: "pending";
  upload: UploadTarget;
};

export type MediaStatus = {
  mediaId: string;
  status: "pending" | "ready" | "failed" | "deleting";
  width: number | null;
  height: number | null;
  errorCode: ImageErrorCode | null;
  previewPath: string | null;
} & (unknown & unknown);

export type WithdrawalStatus = {
  recoveryDeadline: string;
};

export type ProfileView = ProfileRef & {
  bio: string | null;
  visibility: ("public" | "private") | null;
  canViewSavedPlaces: boolean;
  canViewConnections: boolean;
  followerCount: number | null;
  followingCount: number | null;
  /** 함께 표시한 프로필 내용의 버전. 프로필을 신고할 때 화면에 표시한 내용과 함께 받은 값을 사용한다. */
  version: ContentVersion | null;
};

export type ProfileUpdate = {
  /** 공통 사용자명 규칙을 적용한다. */
  username?: string;
  nickname?: string | null;
  bio?: string | null;
  photoId?: string | null;
  visibility?: "public" | "private";
};

export type ProfileCreate = {
  /** 공통 사용자명 규칙을 적용한다. */
  username: string;
  nickname?: string | null;
  bio?: string | null;
};

export type DefaultProfileRequest = {
  profileId: string;
};

export type ProfileDeletionRequest = EmailVerificationRequest & {
  replacementDefaultProfileId?: string;
};

export type ProfileRecommendationPage = {
  items: {
    profile: ProfileView;
    reason?: string;
  }[];
  nextCursor: string | null;
};

export type ProfileSavedPlacesPage = {
  items: {
    place: PlaceSummary;
    effectiveIconCode: string;
  }[];
  nextCursor: string | null;
};

export type PostCreate = {
  text?: string | null;
  photoIds?: string[];
};

export type PostUpdate = {
  text?: string | null;
  photoIds?: string[];
};

export type Post = {
  id: string;
  place: PlaceSummary;
  author: ProfileRef;
  text: string | null;
  photos: MediaRef[];
  createdAt: string;
  updatedAt: string;
  version: ContentVersion;
  /** 작성자에게만 제공하는 노출 제한 상태. */
  restricted?: boolean;
};

export type PostPage = {
  items: Post[];
  nextCursor: string | null;
};

export type FeedItem = {
  kind: "post";
  post: Post;
} | {
  kind: "review";
  /** 홈 피드 리뷰 카드의 ‘가고 싶어요’ 표시에 place.viewer.visitStatus를 사용한다. */
  place: PlaceSummary;
  review: RepresentativeReview;
};

export type HomeFeedPage = {
  items: FeedItem[];
  nextCursor: string | null;
};

export type FollowingReviewPage = {
  items: {
    place: PlaceSummary;
    review: RepresentativeReview;
  }[];
  nextCursor: string | null;
};

export type MapHighlight = {
  kind: "new";
  place: PlaceSummary;
  reviewId: string;
  reviewCreatedAt: string;
} | {
  kind: "open";
  place: PlaceSummary;
  openedOn: string;
} | {
  kind: "hot";
  place: PlaceSummary;
  weeklySaves: number;
};

export type MapHighlights = {
  items: MapHighlight[];
  truncated: boolean;
};

export type FollowState = "none" | "requested" | "following";

export type FollowResult = {
  follow: "requested" | "following";
  requestId: string | null;
};

export type ProfileRelationship = {
  follow: FollowState;
  requestId: string | null;
  closeFriend: boolean;
  blocked: boolean;
};

export type FollowRequest = {
  id: string;
  createdAt: string;
  from: ProfileRef;
  to: ProfileRef;
  status: "pending" | "approved" | "rejected" | "cancelled";
};

export type FollowRequestDecision = {
  decision: "approve" | "reject" | "cancel";
};

export type FollowRequestPage = {
  items: FollowRequest[];
  nextCursor: string | null;
};

export type Notification = {
  id: string;
  kind: "followRequestReceived" | "followRequestApproved" | "followerAdded";
  createdAt: string;
  readAt: string | null;
  actor: ProfileRef | null;
  followRequestId: string | null;
};

export type NotificationPage = {
  items: Notification[];
  nextCursor: string | null;
  unreadCount: number;
};

export type ReportCreate = {
  targetType: "profile" | "post" | "review";
  targetId: string;
  /** 사용자가 화면에서 확인한 내용과 함께 받은 버전. */
  version: ContentVersion;
  reason: ReportReason;
  /** 앞뒤 공백 제거와 NFC 정규화 후 최대 1,000 코드 포인트. */
  description?: string;
};

export type ReportReceipt = {
  id: string;
  createdAt: string;
  alreadyReported: boolean;
};

/** 앞뒤 공백을 제거하고 NFC로 정규화해 저장한 카테고리 또는 레이블 표시 이름. */
export type PlaceTaxonomyName = string;

export type VisitStatus = ("wantToGo" | "visited") | null;

/**
 * 회원 신고 접수와 관리자 조회에서 사용하는 신고 사유 코드.
 */
export type ReportReason = "spam" | "harassment" | "hate" | "sexualContent" | "impersonation" | "other";

/** Every error answer (design/api/README.md, 오류와 재시도). */
export type Error = {
  code: string;
  message: string;
  /** The same value as the response's X-Request-Id header. */
  requestId: string;
  /** Field errors, when the operation defines them. VALIDATION_FAILED leaves them out. */
  fieldErrors?: {
    field: string;
    code: string;
  }[];
  details?: {
    [key: string]: unknown;
  };
};

/** Every operation the web uses, by method and path. */
export type Contract = {
  GET: {
    "/auth/withdrawal-recovery": {
      response: WithdrawalStatus;
    };
    "/consent-documents/{code}/{version}": {
      path: {
        code: string;
        version: string;
      };
      response: ConsentDocumentContent;
    };
    "/discovery/map-highlights": {
      query: {
        south: number;
        west: number;
        north: number;
        east: number;
      };
      response: MapHighlights;
    };
    "/discovery/places": {
      query?: {
        cursor?: string;
        limit?: number;
      };
      response: PlacePage;
    };
    "/discovery/profiles": {
      query?: {
        cursor?: string;
        limit?: number;
      };
      response: ProfileRecommendationPage;
    };
    "/feed/following-reviews": {
      query?: {
        cursor?: string;
        limit?: number;
      };
      response: FollowingReviewPage;
    };
    "/feed/home": {
      query?: {
        cursor?: string;
        limit?: number;
      };
      response: HomeFeedPage;
    };
    "/me/account": {
      response: MemberAccount;
    };
    /** 401, 409 PROFILE_UNAVAILABLE. Cache-Control: private, no-store. */
    "/me/location-consent": {
      response: LocationConsent;
    };
    "/me/blocks": {
      query?: {
        cursor?: string;
        limit?: number;
      };
      response: ProfilePage;
    };
    "/me/close-friends": {
      query?: {
        cursor?: string;
        limit?: number;
      };
      response: ProfilePage;
    };
    "/me/follow-requests": {
      query: {
        direction: "received" | "sent";
        cursor?: string;
        limit?: number;
      };
      response: FollowRequestPage;
    };
    "/me/notifications": {
      query?: {
        cursor?: string;
        limit?: number;
      };
      response: NotificationPage;
    };
    "/me/place-records": {
      query: {
        view: "all" | "saved" | "recorded";
        visitStatus?: "wantToGo" | "visited" | "unset";
        visibility?: "public" | "closeFriends" | "private";
        q?: string;
        cursor?: string;
        limit?: number;
      };
      response: PlaceRecordPage;
    };
    "/me/place-records/{placeId}": {
      path: {
        placeId: string;
      };
      response: PlaceRecord;
    };
    "/me/profile": {
      response: MyProfile;
    };
    "/me/profiles": {
      response: {
        items: AccountProfile[];
      };
    };
    "/media/{mediaId}": {
      path: {
        mediaId: string;
      };
      response: MediaStatus;
    };
    "/media/{mediaId}/preview": {
      path: {
        mediaId: string;
      };
      /** 302 to a signed image address. */
      response: void;
    };
    "/place-options": {
      response: PlaceOptions;
    };
    "/places": {
      query?: {
        q?: string;
        categoryCode?: string;
        cursor?: string;
        limit?: number;
      };
      response: PlacePage;
    };
    "/places/map": {
      query: {
        south: number;
        west: number;
        north: number;
        east: number;
        q?: string;
        categoryCode?: string;
        scope?: "following";
        limit?: number;
        centerLatitude?: number;
        centerLongitude?: number;
      };
      response: MapPlaces;
    };
    "/places/{placeId}": {
      path: {
        placeId: string;
      };
      response: PlaceDetail;
    };
    "/places/{placeId}/posts": {
      path: {
        placeId: string;
      };
      query?: {
        cursor?: string;
        limit?: number;
      };
      response: PostPage;
    };
    "/places/{placeId}/representative-reviews": {
      path: {
        placeId: string;
      };
      query?: {
        scope?: "following";
        profileId?: string;
        cursor?: string;
        limit?: number;
      };
      response: RepresentativeReviewPage;
    };
    "/places/{placeId}/savers": {
      path: {
        placeId: string;
      };
      query?: {
        scope?: "visible" | "following";
        cursor?: string;
        limit?: number;
      };
      response: ProfilePage;
    };
    "/posts/{postId}": {
      path: {
        postId: string;
      };
      response: Post;
    };
    "/posts/{postId}/photos/{mediaId}": {
      path: {
        postId: string;
        mediaId: string;
      };
      /** 302 to a signed image address. */
      response: void;
    };
    "/profiles": {
      query: {
        q: string;
        cursor?: string;
        limit?: number;
      };
      response: ProfilePage;
    };
    "/profiles/{profileId}": {
      path: {
        profileId: string;
      };
      response: ProfileView;
    };
    "/profiles/{profileId}/connections": {
      path: {
        profileId: string;
      };
      query: {
        direction: "followers" | "following";
        cursor?: string;
        limit?: number;
      };
      response: ProfilePage;
    };
    "/profiles/{profileId}/photo/{mediaId}": {
      path: {
        profileId: string;
        mediaId: string;
      };
      /**
       * 302 to a signed image address. Opens as the profile does (a hidden
       * profile's is 404; the viewer's own account's active profiles even
       * while restricted); 404 shows the default image. 400 for a malformed request.
       */
      response: void;
    };
    "/profiles/{profileId}/relationship": {
      path: {
        profileId: string;
      };
      response: ProfileRelationship;
    };
    "/profiles/{profileId}/saved-places": {
      path: {
        profileId: string;
      };
      query?: {
        q?: string;
        cursor?: string;
        limit?: number;
      };
      response: ProfileSavedPlacesPage;
    };
    "/representative-reviews/{reviewId}": {
      path: {
        reviewId: string;
      };
      response: RepresentativeReview;
    };
    "/representative-reviews/{reviewId}/photos/{mediaId}": {
      path: {
        reviewId: string;
        mediaId: string;
      };
      /** 302 to a signed image address. */
      response: void;
    };
    "/signup-sessions/current": {
      response: SignupSession;
    };
  };
  POST: {
    "/auth/link-validations": {
      body: LinkTokenRequest;
      response: LinkStatus;
    };
    "/auth/oauth/{provider}/link": {
      path: {
        provider: OAuthProvider;
      };
      body?: OAuthStartRequest;
      response: OAuthStartResult;
    };
    "/auth/oauth/{provider}/login": {
      path: {
        provider: OAuthProvider;
      };
      body?: OAuthStartRequest;
      response: OAuthStartResult;
    };
    "/auth/password-reset-requests": {
      body: EmailRequest;
      response: void;
    };
    "/auth/password-resets": {
      body: SetPasswordRequest;
      response: void;
    };
    "/auth/session": {
      body: LoginRequest;
      response: AccessSession;
    };
    "/auth/session/profile": {
      body: {
        profileId: string;
      };
      response: AccessSession;
    };
    "/auth/session/refresh": {
      body: {
        profileId?: string;
      };
      response: AccessSession;
    };
    "/auth/withdrawal-recovery": {
      response: AccessSession;
    };
    "/me/account/withdrawal": {
      body: EmailVerificationRequest;
      response: WithdrawalStatus;
    };
    "/me/account/withdrawal/email-challenges": {
      response: EmailChallenge;
    };
    "/me/follow-requests/{requestId}/decisions": {
      path: {
        requestId: string;
      };
      body: FollowRequestDecision;
      response: FollowRequest;
    };
    "/me/profiles": {
      body: ProfileCreate;
      response: MyProfile;
    };
    "/me/profiles/{profileId}/deletion": {
      path: {
        profileId: string;
      };
      body: ProfileDeletionRequest;
      response: void;
    };
    "/me/profiles/{profileId}/deletion/email-challenges": {
      path: {
        profileId: string;
      };
      response: EmailChallenge;
    };
    /** 60 issues per account in the last 60 minutes, then 429 MEDIA_UPLOAD_RATE_LIMITED with Retry-After. */
    "/media/uploads": {
      body: MediaUploadRequest;
      response: MediaUpload;
    };
    "/places/{placeId}/posts": {
      path: {
        placeId: string;
      };
      header: {
        /** The same value when retrying the same writing attempt of the current profile. */
        "Idempotency-Key": string;
      };
      body: PostCreate;
      response: Post;
    };
    "/profile-username-checks": {
      body: {
        username: string;
      };
      response: {
        normalizedUsername: string;
        available: boolean;
      };
    };
    /** 503 SERVICE_UNAVAILABLE when the evidence photos can't be copied: nothing is filed. */
    "/reports": {
      body: ReportCreate;
      response: (ReportReceipt & {
        alreadyReported?: true;
      }) | (ReportReceipt & {
        alreadyReported?: false;
      });
    };
    "/signup-sessions": {
      response: LinkStatus;
    };
    "/signup-sessions/current/complete": {
      body: SignupCompleteRequest;
      response: SignupResult;
    };
    "/signup-sessions/current/email-challenges": {
      body: EmailRequest;
      response: EmailChallenge;
    };
    "/signup-sessions/current/email-verifications": {
      body: EmailVerificationRequest;
      response: {
        email: string;
        emailVerified: true;
      };
    };
  };
  PUT: {
    "/me/blocks/{profileId}": {
      path: {
        profileId: string;
      };
      response: void;
    };
    "/me/close-friends/{profileId}": {
      path: {
        profileId: string;
      };
      response: void;
    };
    "/me/default-profile": {
      body: DefaultProfileRequest;
      response: void;
    };
    /**
     * 이미 같은 버전에 동의했으면 같은 상태를 반환한다. 400 VALIDATION_FAILED,
     * 409 LOCATION_CONSENT_CHANGED(시행 버전과 다름)·PROFILE_UNAVAILABLE,
     * 503 CONSENT_DOCUMENT_UNAVAILABLE(시행 중인 약관 없음)·SERVICE_UNAVAILABLE.
     */
    "/me/location-consent": {
      body: LocationConsentRequest;
      response: LocationConsent & { consented: true };
    };
    "/me/follows/{profileId}": {
      path: {
        profileId: string;
      };
      response: FollowResult;
    };
    "/me/notifications/{notificationId}/read": {
      path: {
        notificationId: string;
      };
      response: Notification;
    };
  };
  PATCH: {
    "/me/place-records/{placeId}": {
      path: {
        placeId: string;
      };
      body: RecordPatch;
      response: PlaceRecord;
    };
    "/me/profile": {
      body: ProfileUpdate;
      response: MyProfile;
    };
    "/posts/{postId}": {
      path: {
        postId: string;
      };
      body: PostUpdate;
      response: Post;
    };
  };
  DELETE: {
    "/auth/session": {
      response: void;
    };
    "/me/blocks/{profileId}": {
      path: {
        profileId: string;
      };
      response: void;
    };
    "/me/close-friends/{profileId}": {
      path: {
        profileId: string;
      };
      response: void;
    };
    "/me/follows/{profileId}": {
      path: {
        profileId: string;
      };
      response: void;
    };
    /** 204. 동의나 시행 중인 약관이 없어도 204다. */
    "/me/location-consent": {
      response: void;
    };
    "/posts/{postId}": {
      path: {
        postId: string;
      };
      response: void;
    };
  };
};
