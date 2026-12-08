import { create } from 'zustand';
import { EMPTY_AD_STATUS, summarizeAdError, type AdStatus } from '@/utils/adStatus';

interface AdStatusState extends AdStatus {
  recordRequest(): void;
  recordLoaded(): void;
  recordFailed(error: unknown): void;
}

/** 메모리 전용(저장·전송 없음). 설정 탭 '광고 상태' 한 줄용. */
export const useAdStatus = create<AdStatusState>((set) => ({
  ...EMPTY_AD_STATUS,
  recordRequest: () => set((s) => ({ requests: s.requests + 1 })),
  recordLoaded: () => set((s) => ({ loads: s.loads + 1, lastOk: Date.now(), lastWasOk: true })),
  recordFailed: (error) => {
    const { code, message } = summarizeAdError(error);
    console.warn(`[ads] banner failed code=${code} message=${message}`);
    set((s) => ({ failures: s.failures + 1, lastWasOk: false, lastError: { code, message, at: Date.now() } }));
  },
}));
