import { paginate } from "./pagination";
import { ApiError, type ReviewFeedEntry, type Page, type PlaceRecord, type Post, type Profile, type RecordPatch, type Schema, type Session } from "../api/types";
import { demoProfile, emptyRecord, feed, friends, places, profileSummary, seedRecords, types } from "./data";
import { savedByProfile, suggestedFeed } from "./suggestions";
import { connectionProfiles, mockFollowerIds, mockFollowingIds } from "./connections";
import { postSummary, samplePosts, type StoredPost } from "./posts";

const sampleReviews = [...feed, ...suggestedFeed];
const otherProfiles = connectionProfiles;

export const STORAGE_KEY = "plasurf.prototype.v1";
import { DEMO_CODE } from "../demo";
export { DEMO_CODE } from "../demo";
export const consents: Schema["ConsentItem"][] = [
  {
    key: "termsOfService",
    version: "2026-11",
    title: "서비스 이용약관",
    url: "/legal/terms",
    required: true,
  },
  {
    key: "privacy",
    version: "2026-11",
    title: "개인정보 수집 및 이용",
    url: "/legal/privacy",
    required: true,
  },
  {
    key: "locationInformation",
    version: "2026-11",
    title: "위치정보 이용약관",
    url: "/legal/location",
    required: true,
  },
];
type Account = {
  email: string;
  profile: Profile;
  records: Record<string, PlaceRecord>;
  followingIds: string[];
};
type Database = {
  version: 1;
  media: Record<string, { profileId: string; url: string }>;
  posts: StoredPost[];
  accounts: Record<string, Account>;
  session: Session;
  identity: string;
  verifiedEmail: string | null;
  challenge: { email: string; expiresAt: number; sentAt: number } | null;
};
type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;
const expires = () => new Date(Date.now() + 86_400_000).toISOString();
const memberSession = (id: string, profileId: string): Session => ({
  state: "authenticated",
  accountId: id,
  profileId,
  expiresAt: expires(),
});
const initial = (): Database => ({
  version: 1,
  media: {},
  posts: [],
  accounts: {
    demo: {
      email: "surfer@example.com",
      profile: structuredClone(demoProfile),
      records: seedRecords(),
      followingIds: friends.map((p) => p.id),
    },
  },
  session: memberSession("demo", demoProfile.id),
  identity: "demo",
  verifiedEmail: null,
  challenge: null,
});

export class MockEngine {
  private db: Database;
  constructor(private storage: Storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : null;
      this.db =
        saved?.version === 1 && saved.accounts && saved.session
          ? saved
          : initial();
    } catch {
      this.db = initial();
    }
    this.db.media ??= {};
    this.db.posts ??= [];
    for (const account of Object.values(this.db.accounts)) {
      account.followingIds ??=
        account.profile.followingCount > 0 ? friends.map((p) => p.id) : [];
      account.profile.followingCount = account.followingIds.length;
    }
    this.persist();
  }
  private persist() {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.db));
    } catch {
      throw new ApiError(
        "STORAGE_UNAVAILABLE",
        "브라우저 저장 공간을 사용할 수 없어요. 저장 공간 설정을 확인해 주세요.",
        503,
      );
    }
  }
  private account() {
    this.expireSession();
    if (this.db.session.state !== "authenticated")
      throw new ApiError(
        "AUTHENTICATION_REQUIRED",
        "로그인 후 이용할 수 있어요.",
        401,
      );
    const account = this.db.accounts[this.db.session.accountId];
    if (!account)
      throw new ApiError(
        "AUTHENTICATION_REQUIRED",
        "다시 로그인해 주세요.",
        401,
      );
    return account;
  }
  private expireSession() {
    if (
      this.db.session.state !== "anonymous" &&
      new Date(this.db.session.expiresAt).getTime() <= Date.now()
    ) {
      this.db.session = { state: "anonymous" };
      this.persist();
    }
  }
  private signup() {
    this.expireSession();
    if (this.db.session.state !== "signupRequired")
      throw new ApiError(
        "AUTHENTICATION_REQUIRED",
        "가입을 다시 시작해 주세요.",
        401,
      );
  }
  selectIdentity(kind: "existing" | "new") {
    if (kind === "new") this.db.identity = `surfer-${Date.now()}`;
    this.db.session = { state: "anonymous" };
    this.persist();
  }
  reset() {
    this.db = initial();
    this.persist();
  }
  simulateOAuthRedirect() {
    const account = this.db.accounts[this.db.identity];
    this.db.session = account
      ? memberSession(this.db.identity, account.profile.id)
      : { state: "signupRequired", expiresAt: expires() };
    this.db.challenge = null;
    this.db.verifiedEmail = null;
    this.persist();
  }
  private summary(place: (typeof places)[number], account: Account) {
    const saved = account.records[place.id]?.saved ?? false;
    return {
      ...place,
      savedByMe: saved,
      savedByFollowing: account.followingIds.some((id) =>
        savedByProfile(id, place.id),
      ),
      savedMemberCount: place.savedMemberCount + (saved ? 1 : 0),
    };
  }
  private connectionIds(profileId: string, direction: "followers" | "following") {
    const accounts = Object.values(this.db.accounts);
    if (direction === "following") {
      const owner = this.accountForProfile(profileId);
      return owner?.followingIds ?? mockFollowingIds(profileId);
    }
    const accountIds = new Set(accounts.map((item) => item.profile.id));
    return [...new Set([
      ...mockFollowerIds(profileId).filter((id) => !accountIds.has(id)),
      ...accounts.filter((item) => item.followingIds.includes(profileId)).map((item) => item.profile.id),
    ])];
  }
  private accountForProfile(id: string) {
    return Object.values(this.db.accounts).find(({ profile }) => profile.id === id);
  }

  private profileInfo(id: string): Schema["ProfileInfo"] | undefined {
    const base = this.accountForProfile(id)?.profile ??
      otherProfiles.find((item) => item.id === id);
    if (!base) return undefined;
    const { username, nickname, photo, bio } = base;
    return {
      id, username, nickname, photo, bio,
      followerCount: this.connectionIds(id, "followers").length,
      followingCount: this.connectionIds(id, "following").length,
    };
  }
  private attachedPhotos(account: Account, ids: unknown): Schema["MediaRef"][] {
    if (!Array.isArray(ids) || ids.length > 10 || new Set(ids).size !== ids.length ||
        ids.some((id) => typeof id !== "string")) {
      throw new ApiError("VALIDATION_FAILED", "사진은 중복 없이 최대 10장까지 첨부할 수 있어요.", 422);
    }
    return ids.map((id) => {
      const media = this.db.media[id];
      if (media?.profileId === account.profile.id) return { id, url: media.url };
      const attached = Object.values(account.records)
        .flatMap((record) => record.representativeRecord?.photos ?? [])
        .find((photo) => photo.id === id);
      if (attached) return attached;
      throw new ApiError("MEDIA_NOT_AVAILABLE", "첨부할 수 없는 사진이에요. 사진을 다시 선택해 주세요.", 422);
    });
  }

  private canReadPlaceRecord(viewer: Account, owner: Account, record: PlaceRecord) {
    if (viewer.profile.id === owner.profile.id) return true;
    return !owner.profile.restricted && record.visibility === "public" &&
      (owner.profile.visibility !== "private" || viewer.followingIds.includes(owner.profile.id));
  }

  private profileReviews(viewer: Account, profileId: string, placeId?: string): ReviewFeedEntry[] {
    const owner = this.accountForProfile(profileId);
    if (!owner) {
      return sampleReviews.filter(({ record }) => record.author.id === profileId &&
        (placeId === undefined || record.placeId === placeId));
    }

    const author = profileSummary(owner.profile);
    const isOwner = viewer.profile.id === profileId;
    const records = placeId === undefined ? Object.values(owner.records) : [owner.records[placeId]];
    return records.flatMap((savedRecord) => {
      const review = savedRecord?.representativeRecord;
      if (!review || (!isOwner && review.restricted) || !this.canReadPlaceRecord(viewer, owner, savedRecord)) return [];
      const place = places.find(({ id }) => id === savedRecord.placeId);
      if (!place) return [];
      const { id, rating, review: text, photos, updatedAt } = review;
      return [{
        place,
        record: { id: `${author.id}:${id}`, placeId: place.id, author, rating, review: text, photos, updatedAt },
      }];
    });
  }

  private followingReviews(viewer: Account, placeId?: string) {
    return [...new Set(viewer.followingIds)]
      .flatMap((profileId) => this.profileReviews(viewer, profileId, placeId))
      .sort((a, b) => b.record.updatedAt.localeCompare(a.record.updatedAt));
  }
  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const result = await this.dispatch<unknown>(method, path, body);
    if (method === "GET" && result && typeof result === "object" && "items" in result && "nextCursor" in result && !path.includes("/connections?")) {
      const page = result as { items: unknown[]; nextCursor: string | null };
      if (page.nextCursor === null) return paginate(page.items, new URL(path, "http://plasurf.test").searchParams) as T;
    }
    if (method === "POST" && path === "/api/v1/map/places/query" && result && typeof result === "object" && "items" in result) {
      const options = body as { cursor?: string; limit?: number };
      const params = new URLSearchParams();
      if (options.cursor) params.set("cursor", options.cursor);
      if (options.limit) params.set("limit", String(options.limit));
      return paginate((result as { items: unknown[] }).items, params) as T;
    }
    return result as T;
  }
  private async dispatch<T>(
    method: string,
    rawPath: string,
    body?: unknown,
  ): Promise<T> {
    if (method === "POST" && rawPath === "/api/v1/media") {
      const account = this.account();
      const file = body instanceof FormData ? body.get("file") : null;
      if (!(file instanceof Blob) || !file.size)
        throw new ApiError("IMAGE_INVALID", "사진 파일을 확인해 주세요.", 422);
      if (
        !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
          file.type,
        )
      )
        throw new ApiError(
          "IMAGE_TYPE_UNSUPPORTED",
          "지원하지 않는 사진 형식이에요.",
          415,
        );
      if (file.size > 10 * 1024 * 1024)
        throw new ApiError(
          "IMAGE_TOO_LARGE",
          "사진은 한 장당 10MB 이하로 선택해 주세요.",
          413,
        );
      const bytes = new Uint8Array(await file.arrayBuffer());
      const signature = Array.from(bytes.slice(0, 12));
      const valid =
        file.type === "image/jpeg"
          ? signature[0] === 0xff &&
          signature[1] === 0xd8 &&
          signature[2] === 0xff
          : file.type === "image/png"
            ? signature.slice(0, 8).join() === "137,80,78,71,13,10,26,10"
            : file.type === "image/gif"
              ? String.fromCharCode(...signature.slice(0, 6)).match(
                /^GIF8[79]a$/,
              )
              : String.fromCharCode(...signature.slice(0, 4)) === "RIFF" &&
              String.fromCharCode(...signature.slice(8, 12)) === "WEBP";
      if (!valid)
        throw new ApiError("IMAGE_INVALID", "사진 파일을 읽지 못했어요.", 422);
      let binary = "";
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const id = `media-${crypto.randomUUID()}`;
      this.db.media[id] = {
        profileId: account.profile.id,
        url: `data:${file.type};base64,${btoa(binary)}`,
      };
      try {
        this.persist();
      } catch (error) {
        delete this.db.media[id];
        throw error;
      }
      return { id } as T;
    }
    const result = this.handle(
      method,
      rawPath,
      body as Record<string, unknown> | undefined,
    );
    return structuredClone(result) as T;
  }
  private handle(
    method: string,
    rawPath: string,
    body: Record<string, unknown> = {},
  ): unknown {
    const url = new URL(rawPath, "http://mock.local");
    const path = url.pathname.replace(/\/$/, "");
    const query = url.searchParams;
    if (path === "/api/v1/auth/session" && method === "GET") {
      this.expireSession();
      return this.db.session;
    }
    if (path === "/api/v1/auth/session" && method === "DELETE") {
      this.db.session = { state: "anonymous" };
      this.db.verifiedEmail = null;
      this.db.challenge = null;
      this.persist();
      return undefined;
    }
    if (path === "/api/v1/auth/kakao/start" && method === "POST")
      return { authorizationUrl: "/auth/result" };
    if (path === "/api/v1/auth/kakao/callback" && method === "GET") {
      this.simulateOAuthRedirect();
      return undefined;
    }
    if (path.startsWith("/api/v1/signup")) {
      this.signup();
      if (method === "GET" && path === "/api/v1/signup")
        return {
          expiresAt:
            this.db.session.state !== "anonymous"
              ? this.db.session.expiresAt
              : expires(),
          requiredConsents: consents,
          verifiedEmail: this.db.verifiedEmail,
        };
      if (method === "POST" && path === "/api/v1/signup/email-challenges") {
        const email = String(body.email ?? "").trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          throw new ApiError(
            "VALIDATION_FAILED",
            "이메일 주소를 확인해 주세요.",
            422,
          );
        if (Object.values(this.db.accounts).some((a) => a.email === email))
          throw new ApiError(
            "EMAIL_UNAVAILABLE",
            "이미 가입된 이메일이에요.",
            409,
          );
        if (this.db.challenge && Date.now() - this.db.challenge.sentAt < 60_000)
          throw new ApiError(
            "EMAIL_SEND_LIMIT_REACHED",
            "잠시 후 다시 요청해 주세요.",
            429,
          );
        this.db.challenge = {
          email,
          expiresAt: Date.now() + 300_000,
          sentAt: Date.now(),
        };
        this.db.verifiedEmail = null;
        this.persist();
        return {
          expiresAt: new Date(this.db.challenge.expiresAt).toISOString(),
        };
      }
      if (method === "POST" && path === "/api/v1/signup/email-verifications") {
        if (
          !this.db.challenge ||
          this.db.challenge.expiresAt <= Date.now() ||
          this.db.challenge.email !== body.email ||
          body.code !== DEMO_CODE
        )
          throw new ApiError(
            "INVALID_OR_EXPIRED_CODE",
            "인증 코드가 맞지 않거나 만료되었어요.",
            422,
          );
        this.db.verifiedEmail = String(body.email);
        this.persist();
        return { verifiedEmail: this.db.verifiedEmail };
      }
      if (method === "POST" && path === "/api/v1/signup") {
        if (!this.db.verifiedEmail || this.db.verifiedEmail !== body.email)
          throw new ApiError(
            "EMAIL_NOT_VERIFIED",
            "먼저 이메일 인증을 완료해 주세요.",
            409,
          );
        const username = String(body.username ?? "");
        if (
          !/^[a-z0-9_.]{1,30}$/.test(username) ||
          String(body.nickname ?? "").length > 20
        )
          throw new ApiError(
            "VALIDATION_FAILED",
            "프로필 입력 내용을 확인해 주세요.",
            422,
          );
        if (
          Object.values(this.db.accounts).some(
            (a) => a.profile.username === username,
          )
        )
          throw new ApiError(
            "USERNAME_UNAVAILABLE",
            "이미 사용 중인 사용자명이에요.",
            409,
          );
        const accepted = body.acceptedConsents as
          Schema["ConsentAcceptance"][] | undefined;
        if (
          !accepted ||
          accepted.length !== 3 ||
          !consents.every((c) =>
            accepted.some((a) => a.key === c.key && a.version === c.version),
          )
        )
          throw new ApiError(
            "CONSENTS_CHANGED",
            "필수 동의 항목을 다시 확인해 주세요.",
            409,
          );
        const profile: Profile = {
          ...structuredClone(demoProfile),
          id: `profile-${this.db.identity}`,
          username,
          nickname: body.nickname ? String(body.nickname) : null,
          bio: null,
          followerCount: 0,
          followingCount: 0,
        };
        this.db.accounts[this.db.identity] = {
          email: String(body.email),
          profile,
          records: {},
          followingIds: [],
        };
        this.db.session = memberSession(this.db.identity, profile.id);
        this.db.challenge = null;
        this.persist();
        return this.db.session;
      }
    }
    const account = this.account();
    if (path === "/api/v1/posts" && method === "POST") {
      const { text, photoIds, placeId } = body ?? {};
      if (typeof placeId !== "string" || !placeId.trim())
        throw new ApiError("VALIDATION_FAILED", "게시글을 남길 장소를 선택해 주세요.", 422);
      const place = places.find(({ id }) => id === placeId);
      if (!place) throw new ApiError("NOT_FOUND", "게시글을 남길 장소를 찾을 수 없어요.", 404);
      if (typeof text !== "string" || text.length > 2000)
        throw new ApiError("VALIDATION_FAILED", "게시글은 2,000자 이하로 입력해 주세요.", 422);
      const photos = this.attachedPhotos(account, photoIds);
      if (!text.trim() && !photos.length)
        throw new ApiError("VALIDATION_FAILED", "글이나 사진을 추가해 주세요.", 422);
      const post: StoredPost = {
        id: `post-${crypto.randomUUID()}`,
        profileId: account.profile.id,
        placeId,
        text: text.trim(),
        photos,
        createdAt: new Date().toISOString(),
      };
      const previous = this.db.posts;
      this.db.posts = [post, ...previous];
      try {
        this.persist();
      } catch (error) {
        this.db.posts = previous;
        throw error;
      }
      return postSummary(post, account.profile, place);
    }
    if (path === "/api/v1/posts" && method === "GET") {
      const placeId = query.get("placeId");
      if (placeId !== null && !places.some(({ id }) => id === placeId))
        throw new ApiError("NOT_FOUND", "장소를 찾을 수 없어요.", 404);
      const visible = new Set([account.profile.id, ...account.followingIds]);
      const authors = new Map(otherProfiles.map((profile) => [profile.id, profile]));
      for (const { profile } of Object.values(this.db.accounts)) {
        if (profile.restricted && profile.id !== account.profile.id) visible.delete(profile.id);
        authors.set(profile.id, profile);
      }
      const items = [...this.db.posts, ...samplePosts]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .flatMap((post) => {
          if (!visible.has(post.profileId) || (placeId !== null && post.placeId !== placeId)) return [];
          const author = authors.get(post.profileId);
          // Older mock data can include posts created before a place was required.
          const place = places.find(({ id }) => id === post.placeId);
          return author && place ? [postSummary(post, author, place)] : [];
        });
      return { items, nextCursor: null } satisfies Page<Post>;
    }
    if (method === "GET" && path === "/api/v1/profiles") {
      const term = query.get("query")?.trim().toLowerCase();
      if (!term || term.length > 30)
        throw new ApiError("VALIDATION_FAILED", "사용자명 검색어를 확인해 주세요.", 400);

      const profiles = new Map(otherProfiles.map((profile) => [profile.id, profile]));
      for (const { profile } of Object.values(this.db.accounts)) {
        if (profile.restricted && profile.id !== account.profile.id) profiles.delete(profile.id);
        else profiles.set(profile.id, profile);
      }
      const matches = [...profiles.values()]
        .filter(({ username }) => username.toLowerCase().includes(term))
        .sort((a, b) => {
          const aExact = a.username.toLowerCase() === term;
          const bExact = b.username.toLowerCase() === term;
          return Number(bExact) - Number(aExact) || a.username.localeCompare(b.username);
        });
      return { items: matches.map(profileSummary), nextCursor: null } satisfies Schema["ProfilePage"];
    }
    const connectionsMatch = path.match(/^\/api\/v1\/profiles\/([^/]+)\/connections$/);
    if (connectionsMatch && method === "GET") {
      const targetId = decodeURIComponent(connectionsMatch[1]);
      if (!this.profileInfo(targetId))
        throw new ApiError("NOT_FOUND", "프로필을 찾을 수 없어요.", 404);
      const owner = Object.values(this.db.accounts).find((item) => item.profile.id === targetId);
      if (targetId !== account.profile.id && owner?.profile.restricted)
        throw new ApiError("NOT_FOUND", "프로필을 찾을 수 없어요.", 404);
      if (targetId !== account.profile.id && owner?.profile.visibility === "private")
        throw new ApiError("FORBIDDEN", "이 목록은 비공개예요.", 403);
      const direction = query.get("direction");
      const cursor = query.get("cursor") ?? "0";
      const limit = Number(query.get("limit") ?? 20);
      if ((direction !== "followers" && direction !== "following") ||
        !/^\d+$/.test(cursor) || !Number.isSafeInteger(Number(cursor)) ||
        !Number.isInteger(limit) || limit < 1 || limit > 100)
        throw new ApiError("VALIDATION_FAILED", "목록 조회 조건을 확인해 주세요.", 400);
      const ids = this.connectionIds(targetId, direction);
      const offset = Number(cursor);
      return {
        items: ids.slice(offset, offset + limit).map((id) => this.profileInfo(id)).filter((item) => !!item),
        nextCursor: offset + limit < ids.length ? String(offset + limit) : null,
      } satisfies Schema["ProfileConnectionPage"];
    }
    const profilePlacesMatch = path.match(
      /^\/api\/v1\/profiles\/([^/]+)\/saved-places$/,
    );
    const profileRecordMatch = path.match(
      /^\/api\/v1\/profiles\/([^/]+)\/places\/([^/]+)\/representative-record$/,
    );
    if (method === "GET" && (profilePlacesMatch || profileRecordMatch)) {
      const targetId = decodeURIComponent(
        (profilePlacesMatch ?? profileRecordMatch)![1],
      );
      const owner = this.accountForProfile(targetId);
      const unknown = !owner && !otherProfiles.some((profile) => profile.id === targetId);
      const restricted = owner?.profile.restricted && targetId !== account.profile.id;
      if (unknown || restricted)
        throw new ApiError("NOT_FOUND", "프로필을 찾을 수 없어요.", 404);
      if (profilePlacesMatch)
        return {
          items: places
            .filter((place) => {
              if (!owner) return savedByProfile(targetId, place.id);
              const record = owner.records[place.id];
              return record?.saved && this.canReadPlaceRecord(account, owner, record);
            })
            .map(
              ({
                id,
                name,
                address,
                position,
                primaryType,
                businessStatus,
                photo,
              }) => ({
                id,
                name,
                address,
                position,
                primaryType,
                businessStatus,
                photo,
                effectiveIconCode: owner?.records[id]?.savedPlaceIconCode ?? primaryType.iconCode,
              }),
            ),
          nextCursor: null,
        } satisfies Schema["ProfileSavedPlacePage"];
      const placeId = decodeURIComponent(profileRecordMatch![2]);
      const [entry] = this.profileReviews(account, targetId, placeId);
      if (!entry) throw new ApiError("NOT_FOUND", "남긴 기록이 없어요.", 404);
      return entry.record;
    }
    const profileMatch = path.match(
      /^\/api\/v1\/profiles\/([^/]+)(\/follow)?$/,
    );
    const unfollowMatch = path.match(/^\/api\/v1\/me\/following\/([^/]+)$/);
    if (profileMatch || unfollowMatch) {
      const targetId = decodeURIComponent((profileMatch ?? unfollowMatch)![1]);
      if (targetId === account.profile.id)
        throw new ApiError(
          "FOLLOW_UNAVAILABLE",
          "자신을 팔로우할 수 없어요.",
          409,
        );
      const target = this.profileInfo(targetId);
      if (!target)
        throw new ApiError("NOT_FOUND", "프로필을 찾을 수 없어요.", 404);
      if (profileMatch && !profileMatch[2] && method === "GET")
        return {
          profile: target,
          viewer: {
            following: account.followingIds.includes(targetId),
            outgoingRequestId: null,
          },
        } satisfies Schema["OtherProfile"];
      const follow = !!profileMatch?.[2] && method === "POST";
      const unfollow = !!unfollowMatch && method === "DELETE";
      if (follow || unfollow) {
        const previous = account.followingIds;
        account.followingIds = follow
          ? [...new Set([...previous, targetId])]
          : previous.filter((id) => id !== targetId);
        account.profile.followingCount = account.followingIds.length;
        try {
          this.persist();
        } catch (error) {
          account.followingIds = previous;
          account.profile.followingCount = previous.length;
          throw error;
        }
        return follow ? { status: "following" } : undefined;
      }
    }
    if (
      path === "/api/v1/me/notifications" &&
      account.profile.id !== demoProfile.id
    )
      return { items: [], nextCursor: null };
    if (
      account.profile.followingCount === 0 &&
      (path === "/api/v1/feed" ||
        path === "/api/v1/me/notifications" ||
        path.endsWith("/following-records") ||
        path.endsWith("/saved-by-following") ||
        (path === "/api/v1/map/places/query" && body.view === "following"))
    )
      return { items: [], nextCursor: null };
    if (path === "/api/v1/places" && method === "GET") {
      const term = query.get("query")?.trim() ?? "";
      if (!term || term.length > 200)
        throw new ApiError(
          "VALIDATION_FAILED",
          "장소 이름을 입력해 주세요.",
          400,
        );
      const items = places
        .filter(
          (p) => p.businessStatus === "operating" && p.name.includes(term),
        )
        .sort((a, b) => Number(b.name === term) - Number(a.name === term));
      return {
        items: items.map((p) => this.summary(p, account)),
        nextCursor: null,
      };
    }
    if (path === "/api/v1/map/places/query" && method === "POST") {
      const bounds = body.bounds as Schema["MapQuery"]["bounds"];
      if (!bounds || (body.view === "search" && (!body.query || !body.origin)))
        throw new ApiError(
          "VALIDATION_FAILED",
          "지도 검색 조건을 확인해 주세요.",
          400,
        );
      return {
        items: places
          .filter(
            (p) =>
              p.position.latitude >= bounds.south &&
              p.position.latitude <= bounds.north &&
              p.position.longitude >= bounds.west &&
              p.position.longitude <= bounds.east &&
              (body.view === "following"
                ? account.followingIds.some((id) => savedByProfile(id, p.id))
                : p.name.includes(String(body.query))),
          )
          .map((p) => this.summary(p, account)),
        nextCursor: null,
      };
    }
    if (path === "/api/v1/place-options")
      return {
        types,
        tags: [],
        savedPlaceIcons: [
          { code: "coffee", label: "커피" },
          { code: "heart", label: "하트" },
          { code: "star", label: "별" },
          { code: "flag", label: "깃발" },
        ],
      };
    if (path === "/api/v1/me/profile" && method === "GET")
      return { ...account.profile, ...this.profileInfo(account.profile.id) };
    if (path === "/api/v1/me/profile" && method === "PATCH") {
      const patch = body as Schema["ProfilePatch"];
      if ((patch.nickname?.length ?? 0) > 20 || (patch.bio?.length ?? 0) > 200)
        throw new ApiError(
          "VALIDATION_FAILED",
          "글자 수를 확인해 주세요.",
          422,
        );
      const next = structuredClone(account.profile);
      if (patch.photoId !== undefined) {
        if (patch.photoId === null) next.photo = null;
        else {
          const media = this.db.media[patch.photoId];
          if (!media || media.profileId !== account.profile.id)
            throw new ApiError(
              "MEDIA_NOT_AVAILABLE",
              "사용할 수 없는 사진이에요. 사진을 다시 선택해 주세요.",
              422,
            );
          next.photo = { id: patch.photoId, url: media.url };
        }
      }
      if (patch.nickname !== undefined) next.nickname = patch.nickname;
      if (patch.bio !== undefined) next.bio = patch.bio;
      if (patch.visibility) next.visibility = patch.visibility;
      const previous = account.profile;
      account.profile = next;
      try {
        this.persist();
      } catch (error) {
        account.profile = previous;
        throw error;
      }
      return account.profile;
    }
    if (path === "/api/v1/me/place-records" && method === "GET") {
      const view = query.get("view");
      if (view !== "saved" && view !== "recorded")
        throw new ApiError(
          "VALIDATION_FAILED",
          "목록 종류를 선택해 주세요.",
          400,
        );
      const visit = query.get("visitStatus");
      return {
        items: Object.values(account.records)
          .filter(
            (r) =>
              (view === "saved"
                ? r.saved
                : r.memo || r.visitStatus || r.representativeRecord) &&
              (!visit ||
                (visit === "unset"
                  ? r.visitStatus === null
                  : r.visitStatus === visit)),
          )
          .map((record) => ({
            place: this.summary(
              places.find((p) => p.id === record.placeId)!,
              account,
            ),
            record,
          })),
        nextCursor: null,
      };
    }
    const recordMatch = path.match(/^\/api\/v1\/me\/place-records\/([^/]+)$/);
    if (recordMatch) {
      const id = decodeURIComponent(recordMatch[1]);
      if (!places.some((p) => p.id === id))
        throw new ApiError("NOT_FOUND", "장소를 찾을 수 없어요.", 404);
      const current = account.records[id] ?? emptyRecord(id);
      if (method === "GET") return current;
      if (method === "PATCH") {
        const patch = body as RecordPatch;
        if (
          (patch.memo?.length ?? 0) > 500 ||
          (patch.representativeRecord?.review?.length ?? 0) > 2000
        )
          throw new ApiError(
            "VALIDATION_FAILED",
            "글자 수를 확인해 주세요.",
            422,
          );
        const rating = patch.representativeRecord?.rating;
        if (
          rating != null &&
          (rating < 1 || rating > 5 || (rating * 2) % 1 !== 0)
        )
          throw new ApiError(
            "VALIDATION_FAILED",
            "별점은 1~5점 사이 0.5점 단위로 입력해 주세요.",
            422,
          );
        const next = { ...current };
        for (const key of [
          "saved",
          "memo",
          "visitStatus",
          "visibility",
          "savedPlaceIconCode",
        ] as const) {
          if (key in patch) Object.assign(next, { [key]: patch[key] });
        }
        if (patch.savedPlaceIconCode && !next.saved)
          throw new ApiError(
            "SAVED_PLACE_REQUIRED",
            "장소를 저장한 후 아이콘을 선택해 주세요.",
            422,
          );
        if (patch.representativeRecord === null)
          next.representativeRecord = null;
        else if (patch.representativeRecord) {
          const old = current.representativeRecord;
          const rep = patch.representativeRecord;
          const photos =
            rep.photoIds === undefined
              ? (old?.photos ?? [])
              : this.attachedPhotos(account, rep.photoIds);
          const value = {
            id: old?.id ?? `own-${id}`,
            rating:
              rep.rating === undefined ? (old?.rating ?? null) : rep.rating,
            review:
              rep.review === undefined ? (old?.review ?? null) : rep.review,
            photos,
            updatedAt: new Date().toISOString(),
            restricted: false,
          };
          next.representativeRecord =
            value.rating || value.review || value.photos.length ? value : null;
        }
        if (!next.saved) next.savedPlaceIconCode = null;
        if (
          next.visibility === null &&
          (next.saved || next.representativeRecord)
        )
          next.visibility = "public";
        const previous = account.records[id];
        account.records[id] = next;
        try {
          this.persist();
        } catch (error) {
          if (previous) account.records[id] = previous;
          else delete account.records[id];
          throw error;
        }
        return next;
      }
    }
    const placeMatch = path.match(
      /^\/api\/v1\/places\/([^/]+)(?:\/(following-records|saved-by-following))?$/,
    );
    if (placeMatch) {
      const place = places.find(
        (p) => p.id === decodeURIComponent(placeMatch[1]),
      );
      if (!place)
        throw new ApiError("NOT_FOUND", "장소를 찾을 수 없어요.", 404);
      if (placeMatch[2] === "following-records")
        return {
          items: this.followingReviews(account, place.id)
            .map((f) => f.record),
          nextCursor: null,
        };
      if (placeMatch[2] === "saved-by-following")
        return {
          items: otherProfiles
            .filter(
              (p) =>
                account.followingIds.includes(p.id) &&
                savedByProfile(p.id, place.id),
            )
            .map(profileSummary),
          nextCursor: null,
        };
      const {
        savedByMe: _saved,
        savedByFollowing: _following,
        savedMemberCount: _count,
        ...info
      } = place;
      return {
        place: { ...info, locationDetail: null, additionalTypes: [], tags: [] },
        savedMemberCount: this.summary(place, account).savedMemberCount,
        myRecord: account.records[place.id] ?? emptyRecord(place.id),
      };
    }
    if (path === "/api/v1/feed")
      return {
        items: this.followingReviews(account)
          .map((f) => ({
            ...f,
            place: this.summary(f.place, account),
          })),
        nextCursor: null,
      } satisfies Page<ReviewFeedEntry>;
    if (path === "/api/v1/me/notifications")
      return {
        items: [
          {
            id: "n1",
            kind: "followerAdded",
            createdAt: "2026-11-30T04:00:00Z",
            actor: profileSummary(friends[0]),
            followRequestId: null,
          },
          {
            id: "n2",
            kind: "followRequestApproved",
            createdAt: "2026-11-29T08:00:00Z",
            actor: profileSummary(friends[1]),
            followRequestId: null,
          },
        ],
        nextCursor: null,
      };
    throw new ApiError("NOT_FOUND", "요청한 화면을 찾을 수 없어요.", 404);
  }
}
