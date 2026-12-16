import React, { useState } from 'react';
import { DueConsentSheet } from './DueConsentSheet';
import { needsDueConsent } from '@/domain/dueConsent';
import { useApp } from '@/store/useApp';

const session = { asked: false };
/** 테스트용: 세션당 1회 플래그 초기화. */
export function resetDueConsentGate() { session.asked = false; }

/** 기존 미동의 예정일이 있으면 확인 시트를 띄운다(세션당 1회: 닫으면 다음 실행 때 다시 묻는다). 오늘 탭에서만 쓴다. */
export function DueConsentGate({ todayKey }: { todayKey: string }) {
  const space = useApp((s) => s.space);
  const grant = useApp((s) => s.grantDueConsent);
  const withdraw = useApp((s) => s.withdrawDueConsent);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const need = needsDueConsent(space, todayKey);
  const close = () => { session.asked = true; setDismissed(true); }; // 닫으면 이 세션에선 다시 묻지 않는다
  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    const e = await fn();
    setBusy(false);
    setErr(e);
    if (!e) close();
  };
  return <DueConsentSheet visible={need && !dismissed && !session.asked} mode="existing" busy={busy} error={err} onAgree={() => void run(grant)} onDecline={() => void run(withdraw)} onClose={close} />;
}
