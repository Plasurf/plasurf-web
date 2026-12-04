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
import { mockFunctionNames } from "@/lib/data/mock";
import type { FailureKind } from "@/lib/mock/engine";
import { mockEngine } from "@/lib/mock/instance";
import { DEMO_CODE } from "@/lib/mock/demo-code";
import { clearAllReviewDrafts } from "@/features/reviews/review-draft";
import { formatDate } from "@/shared/ui/format";
import { useUIStore } from "@/shared/ui/provider";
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

export function MockPanel() {
  const store = mockEngine();
  const state = useSyncExternalStore(store.subscribe, store.devSnapshot, store.devSnapshot);
  const client = useQueryClient();
  const router = useRouter();
  const notify = useUIStore((s) => s.notify);
  const [open, setOpen] = useState(false);
  const [failName, setFailName] = useState("");
  const [failKind, setFailKind] = useState<FailureKind>("unavailable");
  const names = [...new Set(mockFunctionNames)].sort();
  const session = state.session;
  const signedIn = session.state === "authenticated";
  const offsetDays = Math.round(state.settings.clockOffset / 86_400_000);

  /** Run a scenario, then let the app read the store again. */
  async function act(run: () => unknown, done?: string, go?: string) {
    try {
      const result = run();
      await synchronizeSession(client).catch(() => undefined);
      await client.invalidateQueries();
      if (go) router.push(go);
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

        <Section title="계정">
          <div className={styles.row}>
            <Action onClick={() => act(() => store.loginAsDemo(), "데모 계정으로 로그인했어요.", "/")}>데모 계정으로 로그인</Action>
            <Action onClick={() => act(() => store.startNewSignup(), "새 사람으로 가입을 시작해요.", "/signup")}>새 사람으로 가입 시작</Action>
          </div>
          {state.accounts.length > 1 && <p className={styles.label}>이 브라우저의 계정 (다른 회원 입장에서 보기)</p>}
          {state.accounts.length > 1 && state.accounts.map((item) => (
            <div key={item.profileId} className={styles.item}>
              <span>@{item.username}{item.current ? " · 현재" : ""}</span>
              <Action onClick={() => act(() => store.loginAs(item.profileId), `@${item.username}로 로그인했어요.`, "/")} disabled={item.current}>로그인</Action>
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

        <Section title="관계·알림">
          <Action onClick={() => act(() => store.receiveFollow(), session.state === "authenticated" && session.visibility === "private" ? "팔로우 요청이 왔어요" : "새 팔로워가 생겼어요")} disabled={!signedIn}>
            다른 회원이 나를 팔로우
          </Action>
          <p className={styles.note}>내 프로필이 비공개면 요청으로, 공개면 새 팔로워 알림으로 와요.</p>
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

        <Section title="메일함">
          <p className={styles.note}>실제로 보내지 않는 가입 인증 메일이에요. 코드는 항상 {DEMO_CODE}.</p>
          {state.outbox.length === 0 && <p className={styles.note}>받은 메일 없음</p>}
          {state.outbox.slice(0, 5).map((mail) => (
            <div key={mail.id} className={styles.item}>
              <span>
                {mail.to} · <b>{mail.code}</b>
                <small>{new Date(mail.sentAt).toLocaleTimeString("ko-KR")} 발송</small>
              </span>
              <span className={mail.status === "유효" ? styles.ok : styles.off}>{mail.status}</span>
            </div>
          ))}
          <div className={styles.row}>
            <Action onClick={() => act(() => store.expireSignupCode(), "인증 코드를 만료시켰어요.")} disabled={state.outbox[0]?.status !== "유효"}>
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
