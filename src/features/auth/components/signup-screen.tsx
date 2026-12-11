"use client";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { usesFakeServer } from "@/lib/data/mode";
import { Modal } from "@/shared/ui/components";
import { useSignup } from "../use-signup";
import { AuthFrame } from "./auth-frame";
import { SignupConsentStep } from "./signup-consent-step";
import { SignupEmailStep } from "./signup-email-step";
import { SignupProfileStep } from "./signup-profile-step";

export function SignupScreen() {
  const signup = useSignup();
  const { step, legal, setLegal } = signup;
  const titles = [
    "이메일을 알려 주세요.",
    "어떤 이름으로 만날까요?",
    "마지막으로 확인해 주세요.",
  ];
  return (
    <AuthFrame>
      <div className="signup-form">
        <Link href="/login" className="back-link">
          <ChevronLeft size={16} />
          로그인으로
        </Link>
        <div className="signup-progress" aria-label={`가입 ${step + 1}/3단계`}>
          {["이메일 확인", "프로필 입력", "필수 동의"].map((s, i) => (
            <span key={s} className={i <= step ? "active" : ""}>
              <b>{i < step ? <Check size={12} /> : i + 1}</b>
              {s}
              {i < 2 && <ChevronRight size={13} />}
            </span>
          ))}
        </div>
        <span className="eyebrow">NICE TO MEET YOU</span>
        <h2>{titles[step]}</h2>
        <p className="muted">
          {
            [
              "안전한 계정 이용을 위해 이메일을 확인해요.",
              "나를 표현하는 작은 이름, 나만의 취향의 시작.",
              "즐거운 장소 탐색을 위한 약속이에요.",
            ][step]
          }
        </p>
        {step === 0 && <SignupEmailStep signup={signup} />}
        {step === 1 && <SignupProfileStep signup={signup} />}
        {step === 2 && <SignupConsentStep signup={signup} />}
      </div>
      {legal && (
        <Modal title={legal.title} onClose={() => setLegal(undefined)}>
          <p className="muted">
            {legal.version} 버전 ·{" "}
            <a href={legal.url} target="_blank" rel="noreferrer" className="text-link">문서 열기</a>
          </p>
          {/* Only the mock keeps everything in this browser. */}
          {usesFakeServer && (
            <>
              <p className="muted">
                이 문서는 화면 흐름을 확인하기 위한 예시입니다. 실제 약관 본문은
                정식 서비스 연결 시 제공됩니다.
              </p>
              <p>
                데모에서 입력한 이메일과 프로필, 장소 기록은 이 브라우저의 저장
                공간에만 보관됩니다. 외부 카카오 인증이나 메일 발송은 수행하지
                않습니다.
              </p>
            </>
          )}
          <div className="modal-actions">
            <button className="button" onClick={() => setLegal(undefined)}>
              확인
            </button>
          </div>
        </Modal>
      )}
    </AuthFrame>
  );
}
