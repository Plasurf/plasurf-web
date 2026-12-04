import type { OAuthProvider } from "@/lib/data/types";

/** Social sign-ins the service offers (policy: 로그인 수단 연결), in display order. */
export const PROVIDERS: OAuthProvider[] = ["kakao", "naver", "google"];

export const PROVIDER_NAME: Record<OAuthProvider, string> = {
  kakao: "카카오",
  naver: "네이버",
  google: "구글",
};

export function isProvider(value: string | null): value is OAuthProvider {
  return value === "kakao" || value === "naver" || value === "google";
}
