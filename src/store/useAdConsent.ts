import { create } from 'zustand';
import { gatherConsent, readConsent, showPrivacyOptions, type ConsentSnapshot } from '@/native/adsConsent';

export const CONSENT_TIMEOUT_MS = 8000;

interface AdConsentState {
  phase: 'idle' | 'gathering' | 'done';
  canRequestAds: boolean;
  consentStatus: string;
  privacyOptionsRequired: boolean;
  /** 부팅 뒤 1회. 호출 측은 기다리지 않는다(8초 타임아웃, 절대 reject 하지 않음). */
  gather(): Promise<void>;
  openPrivacyOptions(): Promise<void>;
}

/** 메모리 전용. 동의 값 자체는 UMP SDK 가 기기에 보관한다(로그아웃·탈퇴와 무관하게 유지). */
export const useAdConsent = create<AdConsentState>((set, get) => {
  const apply = (s: ConsentSnapshot) => set({ canRequestAds: s.canRequestAds, consentStatus: s.status, privacyOptionsRequired: s.privacyOptionsRequired });
  return {
    phase: 'idle',
    canRequestAds: false,
    consentStatus: 'UNKNOWN',
    privacyOptionsRequired: false,
    gather: async () => {
      if (get().phase !== 'idle') return;
      set({ phase: 'gathering' });
      let timedOut = false;
      const work = gatherConsent().then(
        (s) => { apply(s); set({ phase: 'done' }); },
        async () => {
          if (timedOut) return;
          apply(await readConsent());
          set({ phase: 'done' });
        },
      );
      const timeout = new Promise<void>((resolve) => {
        const timer = setTimeout(async () => {
          if (get().phase === 'gathering') {
            timedOut = true;
            // 이전에 받아 둔 동의 정보가 있으면 그것으로 판단(없으면 광고 요청 없음). 늦게 끝난 gather 결과는 위에서 덮어쓴다.
            apply(await readConsent());
            set({ phase: 'done' });
          }
          resolve();
        }, CONSENT_TIMEOUT_MS);
        void work.then(() => clearTimeout(timer)).then(resolve);
      });
      await timeout;
    },
    openPrivacyOptions: async () => {
      try { apply(await showPrivacyOptions()); } catch { /* 폼 실패는 조용히 무시 */ }
    },
  };
});
