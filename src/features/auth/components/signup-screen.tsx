"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Modal } from "@/shared/ui/components";
import { useSignup } from "../use-signup";
import { AuthFrame } from "./auth-frame";
import { ConsentDocumentText } from "./consent-document";
import documentStyles from "./consent-document.module.css";
import { SignupAgeStep } from "./signup-age-step";
import { SignupConsentStep } from "./signup-consent-step";
import { SignupEmailStep } from "./signup-email-step";
import { SignupProfileStep } from "./signup-profile-step";

export function SignupScreen() {
  const signup = useSignup();
  const { step, legal, setLegal } = signup;
  // Asked on every visit to this screen: the answer is kept nowhere else.
  const [olderThan14, setOlderThan14] = useState(false);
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
        {olderThan14 ? (
          <>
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
          </>
        ) : (
          <>
            <span className="eyebrow">BEFORE WE START</span>
            <h2>가입하기 전에 확인해 주세요.</h2>
            <p className="muted">Plasurf는 만 14세 이상부터 가입할 수 있어요.</p>
            <SignupAgeStep onConfirm={() => setOlderThan14(true)} />
          </>
        )}
      </div>
      {legal && (
        <Modal title={legal.title} onClose={() => setLegal(undefined)} wide>
          <p className={`muted ${documentStyles.version}`}>{legal.version} 버전</p>
          <div className={documentStyles.scroll} role="region" tabIndex={0} aria-label={`${legal.title} 원문`}>
            <ConsentDocumentText code={legal.key} version={legal.version} />
          </div>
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
