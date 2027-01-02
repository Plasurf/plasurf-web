"use client";
// Development only: the Mock panel changes the in-browser store directly to
// set up situations (who is signed in, what other members do, failures,
// time). It is the one place outside lib/data that imports lib/mock.
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { FlaskConical, X } from "lucide-react";
import { synchronizeSession } from "@/features/auth/session";
// Imported so every data function registers its name for the failure list.
import "@/lib/data/accounts";
import "@/lib/data/feed";
import "@/lib/data/media";
import "@/lib/data/notifications";
import "@/lib/data/places";
import "@/lib/data/posts";
import "@/lib/data/profiles";
import "@/lib/data/records";
import "@/lib/data/relationships";
import "@/lib/data/safety";
import { dataFunctionNames } from "@/lib/data/run";
import type { FailureKind } from "@/lib/mock/engine";
import { mockEngine } from "@/lib/mock/instance";
import { accounts } from "@/lib/data/accounts";
import { DEMO_CODE } from "@/lib/mock/demo-code";
import { DEMO_PASSWORD } from "@/lib/mock/store/dev";
import { clearAllReviewDrafts } from "@/features/reviews/review-draft";
import { formatDate } from "@/shared/ui/format";
import { useUIStore } from "@/shared/ui/provider";

const MAIL_PURPOSE = { signup: "가입", withdrawal: "탈퇴", passwordReset: "비밀번호", profileDeletion: "프로필 삭제" } as const;

/** Where a simulated sign-in lands, like the real login result page. */
const loginResultPath = (result: unknown) =>
  result === "withdrawalPending" ? "/account/recovery" : result === "accountUnavailable" ? "/auth/result?result=accountUnavailable" : "/";
import styles from "./mock-panel.module.css";

/** Shown in development, or in a build with NEXT_PUBLIC_MOCK_PANEL=1. */
export const mockPanelEnabled = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_MOCK_PANEL === "1";

const KINDS: { value: FailureKind; label: string }[] = [
  { value: "unavailable", label: "일시 장애" },
  { value: "invalid", label: "입력 오류" },
  { value: "forbidden", label: "권한 없음" },
  { value: "notFound", label: "찾을 수 없음" },
  { value: "conflict", label: "상태 충돌" },
  { value: "unauthenticated", label: "로그인 필요" },
];
const LATENCIES = [{ value: 80, label: "보통 (80ms)" }, { value: 1000, label: "느림 (1초)" }, { value: 3000, label: "매우 느림 (3초)" }];

/** The sample places' area (Seongsu), for the home map's `at`. */
const SAMPLE_AREA = "37.5445,127.0450";

export function MockPanel() {
  const store = mockEngine();
  const state = useSyncExternalStore(store.subscribe, store.devSnapshot, store.devSnapshot);
  const client = useQueryClient();
  const router = useRouter();
  const notify = useUIStore((s) => s.notify);
  const [open, setOpen] = useState(false);
  const [failName, setFailName] = useState("");
  const [failKind, setFailKind] = useState<FailureKind>("unavailable");
  const names = [...new Set(dataFunctionNames)].sort();
  const session = state.session;
  const signedIn = session.state === "authenticated";
  const offsetDays = Math.round(state.settings.clockOffset / 86_400_000);

  /**
   * Run a scenario, then let the app read the store again. `elsewhere`: the
   * change happens as in another tab, so this tab's screens keep what they show.
   */
  async function act(run: () => unknown, done?: string, go?: string | ((result: unknown) => string), { elsewhere = false } = {}) {
    try {
      const result = await run();
      await synchronizeSession(client).catch(() => undefined);
      if (!elsewhere) await client.invalidateQueries();
      if (go) router.push(typeof go === "function" ? go(result) : go);
      if (done) notify(typeof result === "string" ? `${done} (${result})` : done);
    } catch (error) {
      notify((error as Error).message, true);
    }
  }

  if (!open)
    return (
      <button type="button" className={styles.launcher} onClick={() => setOpen(true)} aria-label="Mock 패널 열기">
        <FlaskConical size={16} aria-hidden="true" />
        Mock
      </button>
    );

  return (
    <aside className={styles.panel} aria-label="Mock 패널" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
      <header className={styles.header}>
        <h2>
          <FlaskConical size={16} aria-hidden="true" /> Mock 시나리오
        </h2>
        <button type="button" className="icon-button" aria-label="Mock 패널 닫기" onClick={() => setOpen(false)}>
          <X size={18} />
        </button>
      </header>

      <div className={styles.body}>
        <Section title="현재 세션">
          <p className={styles.note}>
            {signedIn ? `@${session.username}로 로그인` : session.state === "signupRequired" ? "가입 진행 중" : "로그인하지 않음"}
          </p>
          <div className={styles.row}>
            <Action onClick={() => act(() => store.expireCurrentSession(), "세션을 만료시켰어요.")} disabled={session.state === "anonymous"}>
              세션 강제 만료
            </Action>
            <Action onClick={() => act(() => store.logout(), "로그아웃했어요.", "/login")} disabled={session.state === "anonymous"}>
              로그아웃
            </Action>
          </div>
        </Section>

        <Section title="지도">
          {/* New maps open at Seoul City Hall (기본 지도 위치); the sample places are in Seongsu. */}
          <p className={styles.note}>예시 장소는 성수 일대에 있어요. 새 지도는 서울시청에서 시작해요.</p>
          <div className={styles.row}>
            <Action onClick={() => { setOpen(false); router.push(`/?at=${SAMPLE_AREA}`); }}>성수 일대로 홈 지도 열기</Action>
          </div>
        </Section>

        <Section title="계정">
          <div className={styles.row}>
            <Action onClick={() => act(() => store.loginAsDemo(), "데모 계정으로 로그인했어요.", loginResultPath)}>데모 계정으로 로그인</Action>
            <Action onClick={() => act(() => store.startNewSignup(), "새 사람으로 가입을 시작해요.", "/signup")}>새 사람으로 가입 시작</Action>
          </div>
          {(state.accounts.length > 1 || state.accounts.some((item) => item.withdrawal)) && <p className={styles.label}>이 브라우저의 계정 (다른 회원 입장에서 보기)</p>}
          {(state.accounts.length > 1 || state.accounts.some((item) => item.withdrawal)) && state.accounts.map((item) => (
            <div key={item.profileId} className={styles.item}>
              <span>
                @{item.username}{item.current ? " · 현재" : ""}
                {item.withdrawal && <small>{item.withdrawal.past ? "탈퇴 · 복구 마감 지남" : `탈퇴 예약 · ${formatDate(item.withdrawal.recoveryDeadline)}까지 취소 가능`}</small>}
              </span>
              <Action
                onClick={() => act(() => store.loginAs(item.profileId), item.withdrawal ? `@${item.username}로 다시 로그인했어요.` : `@${item.username}로 로그인했어요.`, loginResultPath)}
                disabled={item.current}
              >
                로그인
              </Action>
            </div>
          ))}
          {signedIn && (
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={session.visibility === "private"}
                onChange={(event) => act(() => store.setMyVisibility(event.target.checked ? "private" : "public"))}
              />
              내 프로필 비공개
            </label>
          )}
        </Section>

        <Section title="프로필">
          {state.profiles.map((item) => (
            <div key={item.id} className={styles.item}>
              <span>
                @{item.username}
                <small>{[item.current && "이 탭", item.isDefault && "기본"].filter(Boolean).join(" · ") || "\u00a0"}</small>
              </span>
              <Action onClick={() => act(() => accounts.switchProfile(item.id), `@${item.username}로 전환했어요.`, "/profile")} disabled={item.current}>전환</Action>
            </div>
          ))}
          <div className={styles.row}>
            <Action onClick={() => act(() => store.addMockProfiles(state.profiles.length + 1), "프로필을 추가했어요")} disabled={!signedIn || state.profiles.length >= 5}>프로필 하나 추가</Action>
            <Action onClick={() => act(() => store.addMockProfiles(5), "프로필을 5개로 채웠어요")} disabled={!signedIn || state.profiles.length >= 5}>5개까지 채우기</Action>
          </div>
          <p className={styles.note}>전환은 이 탭에만 적용돼요. 프로필 삭제 코드도 메일함에 와요.</p>
        </Section>

        <Section title="탈퇴">
          <Action onClick={() => act(() => store.scheduleMyWithdrawalNow(), "탈퇴를 예약했어요.", (deadline) => `/account/recovery?scheduled=${encodeURIComponent(String(deadline))}`)} disabled={!signedIn}>
            내 계정 탈퇴 예약 (코드 없이)
          </Action>
          <p className={styles.note}>예약한 계정은 위 계정 목록의 로그인으로 다시 로그인하면 계정 삭제 취소 화면이 떠요.</p>
          {state.accounts.filter((item) => item.withdrawal).map((item) => (
            <div key={item.profileId} className={styles.item}>
              <span>@{item.username}</span>
              <span className={styles.row}>
                <Action onClick={() => act(() => store.passWithdrawalDeadline(item.profileId), "복구 마감이 지났어요.")} disabled={item.withdrawal!.past}>마감 지나게</Action>
                <Action onClick={() => act(() => store.clearWithdrawal(item.profileId), "탈퇴 예약을 없앴어요.")}>예약 해제</Action>
              </span>
            </div>
          ))}
          {state.recovery && (
            <div className={styles.item}>
              <span>
                @{state.recovery.username} 취소 대기
                <small>{state.recovery.expired ? "취소 시간 지남" : `${new Date(state.recovery.expiresAt).toLocaleTimeString("ko-KR")}까지 취소 가능`}</small>
              </span>
              <Action onClick={() => act(() => store.expireWithdrawalRecovery(), "취소 시간을 끝냈어요.")} disabled={state.recovery.expired}>취소 시간 만료</Action>
            </div>
          )}
        </Section>

        <Section title="관계·알림">
          <Action onClick={() => act(() => store.receiveFollow(), session.state === "authenticated" && session.visibility === "private" ? "팔로우 요청이 왔어요" : "새 팔로워가 생겼어요")} disabled={!signedIn}>
            다른 회원이 나를 팔로우
          </Action>
          <p className={styles.note}>내 프로필이 비공개면 요청으로, 공개면 새 팔로워 알림으로 와요.</p>
          <Action onClick={() => act(() => store.editFollowingReview(), "다른 탭에서 리뷰를 고쳤어요", undefined, { elsewhere: true })} disabled={!signedIn}>
            지인이 최근 리뷰를 고침
          </Action>
          <p className={styles.note}>작성자가 다른 탭에서 고친 것처럼, 이 탭의 화면은 그대로 둬요. 그 리뷰를 신고하면 보고 있던 버전이 달라 최신 내용을 확인하라는 안내가 나와요.</p>
          {state.sentRequests.length > 0 && <p className={styles.label}>내가 보낸 팔로우 요청</p>}
          {state.sentRequests.map((request) => (
            <div key={request.id} className={styles.item}>
              <span>@{request.username}</span>
              <span className={styles.row}>
                <Action onClick={() => act(() => store.answerMyRequest(request.id, true), "요청이 승인됐어요.")}>승인</Action>
                <Action onClick={() => act(() => store.answerMyRequest(request.id, false), "요청이 거절됐어요.")}>거절</Action>
              </span>
            </div>
          ))}
        </Section>

        <Section title="운영 조치">
          <label className={styles.toggle}>
            <input
              type="checkbox"
              disabled={!signedIn}
              checked={signedIn && session.restricted}
              onChange={(event) => act(() => store.setRestriction({ kind: "profile" }, event.target.checked))}
            />
            내 프로필 노출 제한
          </label>
          {state.myReviews.length > 0 && <p className={styles.label}>내 리뷰 노출 제한</p>}
          {state.myReviews.map((review) => (
            <label key={review.placeId} className={styles.toggle}>
              <input
                type="checkbox"
                checked={review.restricted}
                onChange={(event) => act(() => store.setRestriction({ kind: "review", placeId: review.placeId }, event.target.checked))}
              />
              {review.placeName}
            </label>
          ))}
          {signedIn && state.myReviews.length === 0 && <p className={styles.note}>남긴 리뷰가 없어요.</p>}
        </Section>

        <Section title="로그인 수단">
          <Action onClick={() => act(() => store.setDemoPassword(), "데모 계정 비밀번호를 정했어요")}>
            데모 계정에 비밀번호 설정
          </Action>
          <p className={styles.note}>surfer@example.com / {DEMO_PASSWORD} 로 이메일 로그인할 수 있어요.</p>
          <label className={styles.toggle}>
            <input type="checkbox" checked={!!state.settings.linkConflict} onChange={(event) => act(() => store.setLinkConflict(event.target.checked))} />
            다음 소셜 연결은 충돌 (다른 계정에 연결된 소셜 계정)
          </label>
          <p className={styles.note}>데모 계정은 카카오만 연결돼 있어요. 로그인 화면에서 네이버·구글을 누르면 연결된 계정이 없는 소셜 계정으로 보고 새 가입으로 넘어가요.</p>
        </Section>

        <Section title="메일함">
          <p className={styles.note}>실제로 보내지 않는 메일(가입·탈퇴 코드, 비밀번호 링크)이에요. 코드는 항상 {DEMO_CODE}.</p>
          {state.outbox.length === 0 && <p className={styles.note}>받은 메일 없음</p>}
          {state.outbox.slice(0, 5).map((mail) => (
            <div key={mail.id} className={styles.item}>
              <span>
                {MAIL_PURPOSE[mail.purpose]} · {mail.to}{mail.code && <> · <b>{mail.code}</b></>}
                <small>{new Date(mail.sentAt).toLocaleTimeString("ko-KR")} 발송</small>
              </span>
              {mail.link && mail.status === "유효" ? (
                <Action onClick={() => { setOpen(false); router.push(mail.link!); }}>링크 열기</Action>
              ) : (
                <span className={mail.status === "유효" ? styles.ok : styles.off}>{mail.status}</span>
              )}
            </div>
          ))}
          <div className={styles.row}>
            <Action onClick={() => act(() => store.expireSignupCode(), "인증 코드를 만료시켰어요.")} disabled={state.outbox[0]?.purpose !== "signup" || state.outbox[0]?.status !== "유효"}>
              코드 만료시키기
            </Action>
            <Action onClick={() => act(() => store.resetSendLimits(), "발송 한도를 초기화했어요.")}>발송 한도 초기화</Action>
          </div>
        </Section>

        <Section title="장애 주입">
          <label className={styles.toggle}>
            <input type="checkbox" checked={state.settings.failAll} onChange={(event) => act(() => store.setFailAll(event.target.checked))} />
            모든 요청 실패 (일시 장애)
          </label>
          <label className={styles.toggle}>
            <input type="checkbox" checked={state.settings.photoFailure} onChange={(event) => act(() => store.setPhotoFailure(event.target.checked))} />
            사진 변환 실패
          </label>
          <label className={styles.toggle}>
            <input type="checkbox" checked={!!state.settings.mediaNotReady} onChange={(event) => act(() => store.setMediaNotReady(event.target.checked))} />
            다음 사진 첨부는 아직 준비 중 (409 MEDIA_NOT_READY)
          </label>
          <label className={styles.toggle}>
            <input type="checkbox" checked={state.settings.storageFull} onChange={(event) => act(() => store.setStorageFull(event.target.checked))} />
            저장 공간 가득 참 (저장·변경 실패)
          </label>
          <label className={styles.field}>
            응답 속도
            <select value={state.settings.latency} onChange={(event) => act(() => store.setLatency(Number(event.target.value)))}>
              {LATENCIES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <p className={styles.label}>특정 함수만 실패</p>
          <div className={styles.row}>
            <select aria-label="실패시킬 함수" value={failName} onChange={(event) => setFailName(event.target.value)}>
              <option value="">함수 선택</option>
              {names.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <select aria-label="실패 종류" value={failKind} onChange={(event) => setFailKind(event.target.value as FailureKind)}>
              {KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
            </select>
            <Action onClick={() => failName && act(() => store.setFailure(failName, failKind))} disabled={!failName}>추가</Action>
          </div>
          {Object.entries(state.settings.failures).map(([name, kind]) => (
            <div key={name} className={styles.item}>
              <span>{name} · {KINDS.find((item) => item.value === kind)?.label}</span>
              <Action onClick={() => act(() => store.setFailure(name, null))}>해제</Action>
            </div>
          ))}
          <Action onClick={() => act(() => store.clearFailures(), "장애 설정을 모두 해제했어요.")}>모두 해제</Action>
        </Section>

        <Section title="시간 이동">
          <p className={styles.note}>
            지금: {formatDate(new Date(state.now).toISOString())}
            {offsetDays ? ` (+${offsetDays}일)` : " (실제 시각)"}. 로그인은 유지돼요.
          </p>
          <div className={styles.row}>
            {[1, 7, 30].map((days) => (
              <Action key={days} onClick={() => act(() => store.shiftClock(days), `${days}일 뒤로 이동했어요.`)}>+{days}일</Action>
            ))}
            <Action onClick={() => act(() => store.resetClock(), "실제 시각으로 되돌렸어요.")} disabled={!offsetDays}>되돌리기</Action>
          </div>
          <p className={styles.note}>NEW 7일, OPEN 30일, 인증 코드 10분, 사용자명 보호 30일이 이 시계를 따라요.</p>
        </Section>

        <Section title="데이터">
          <Action
            danger
            onClick={() => act(() => {
              clearAllReviewDrafts(window.localStorage);
              store.reset();
            }, "데모 데이터를 처음 상태로 되돌렸어요.", "/")}
          >
            데모 데이터 초기화
          </Action>
        </Section>
      </div>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Action({ children, onClick, disabled, danger }: { children: ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" className={`${styles.action} ${danger ? styles.danger : ""}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
