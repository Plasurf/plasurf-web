"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { useAccountId } from "@/features/auth/queries";
import { accounts } from "@/lib/data/accounts";
import type { LocationConsent } from "@/lib/data/types";
import { useUIStore } from "@/shared/ui/provider";
import { locationConsentOptions, useLocationConsent } from "../queries";
import styles from "./location-consent-settings.module.css";
import { clearMapCamera } from "@/features/home/map-camera";

/**
 * Account settings: whether the account consented to the location terms in
 * effect, and withdrawing it (policy: 현재 위치 이용). Consenting happens where
 * the location is asked for (a map's 현재 위치로 이동).
 */
export function LocationConsentSettings({ active }: { active: boolean }) {
  const accountId = useAccountId();
  const client = useQueryClient();
  const notify = useUIStore((state) => state.notify);
  const consent = useLocationConsent(active);
  const [busy, setBusy] = useState(false);

  async function withdraw() {
    setBusy(true);
    try {
      await accounts.withdrawLocationConsent();
      // Maps open in this tab drop the location at once (useCurrentLocation),
      // and a view it led to isn't reopened or carried to the search map.
      clearMapCamera();
      client.setQueryData<LocationConsent>(locationConsentOptions(accountId).queryKey, (current) =>
        ({ terms: current?.terms ?? null, consented: false }));
      notify("위치정보 이용 동의를 철회했어요. 현재 위치를 쓰려면 다시 동의해 주세요.");
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.section} aria-labelledby="location-consent-heading">
      <h3 id="location-consent-heading">위치정보 이용</h3>
      {consent.error ? (
        <p className="field-error" role="alert">{consent.error.message}</p>
      ) : !consent.data ? null : (
        <div className={styles.row}>
          <MapPin size={17} aria-hidden="true" />
          <span className={styles.name}>
            {consent.data.terms?.title ?? "위치정보 이용약관"}
            <small>{consent.data.consented ? `${consent.data.terms?.version} 버전에 동의함` : "동의하지 않음"}</small>
          </span>
          {consent.data.consented && (
            <button type="button" className="text-link" disabled={busy} onClick={() => void withdraw()}>
              {busy ? "철회하는 중…" : "동의 철회"}
            </button>
          )}
        </div>
      )}
      <p className={styles.note}>지도에서 현재 위치로 이동을 누를 때 동의를 받아요. 철회하면 현재 위치와 거리를 더 보여 주지 않아요.</p>
    </section>
  );
}
