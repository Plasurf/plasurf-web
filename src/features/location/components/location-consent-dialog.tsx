"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { ConsentDocumentText } from "@/features/auth/components/consent-document";
import documentStyles from "@/features/auth/components/consent-document.module.css";
import { accounts } from "@/lib/data/accounts";
import { DataError } from "@/lib/data/errors";
import { Modal } from "@/shared/ui/components";
import { locationConsentOptions, useLocationConsentState } from "../queries";

/**
 * Asks for the location terms in effect before the device location is used
 * (policy: 현재 위치 이용), with the terms' text and what the location is for.
 * The consent is saved first; only then is the browser asked. Shows the
 * consent last read (useCurrentLocation reads it before opening this).
 */
export function LocationConsentDialog({ onAccepted, onClose }: { onAccepted: () => void; onClose: () => void }) {
  const accountId = useAccountId();
  const client = useQueryClient();
  const consent = useLocationConsentState();
  const terms = consent?.terms ?? null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The terms changed while this was open: the new text is showing now.
  const [changed, setChanged] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  async function accept() {
    if (!terms || busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await accounts.acceptLocationConsent(terms.version);
      client.setQueryData(locationConsentOptions(accountId).queryKey, saved);
      onAccepted();
    } catch (e) {
      if (e instanceof DataError && e.code === "LOCATION_CONSENT_CHANGED") {
        try {
          // Show the version in effect now and ask again.
          const now = await client.fetchQuery({ ...locationConsentOptions(accountId), staleTime: 0 });
          // Already consented to it meanwhile (another tab): nothing to ask.
          if (now.consented) onAccepted();
          else setChanged(true);
        } catch (reload) {
          setError((reload as Error).message);
        }
      } else if (e instanceof DataError && e.code === "CONSENT_DOCUMENT_UNAVAILABLE") {
        setUnavailable(true);
      } else {
        setError((e as Error).message);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!terms || unavailable) {
    return (
      <Modal title="현재 위치를 쓸 수 없어요" onClose={onClose}>
        <h3>지금은 현재 위치를 쓸 수 없어요</h3>
        <p className="muted">위치정보 이용약관을 확인할 수 없어요. 지도는 지금처럼 옮기거나 검색해서 둘러볼 수 있어요.</p>
        <div className="modal-actions">
          <button type="button" className="button" onClick={onClose}>확인</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="위치정보 이용 동의" onClose={() => { if (!busy) onClose(); }} wide>
      <p>
        현재 위치로 지도를 옮기고 장소까지의 거리를 보여 드리려면 <b>{terms.title}</b>에 동의해 주세요.
        동의한 뒤 브라우저가 위치 권한을 물어요. 동의는 설정의 계정 설정에서 언제든 철회할 수 있어요.
      </p>
      {changed && (
        <p className="field-error" role="alert">약관이 바뀌었어요. 바뀐 내용을 확인하고 다시 동의해 주세요.</p>
      )}
      <p className={`muted ${documentStyles.version}`}>{terms.title} · {terms.version} 버전</p>
      <div className={documentStyles.scroll} role="region" tabIndex={0} aria-label={`${terms.title} 원문`}>
        <ConsentDocumentText code={terms.code} version={terms.version} />
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="button secondary" disabled={busy} onClick={onClose}>
          동의하지 않음
        </button>
        <button type="button" className="button" disabled={busy} onClick={() => void accept()}>
          {busy ? "저장 중…" : "동의하고 현재 위치 보기"}
        </button>
      </div>
    </Modal>
  );
}
