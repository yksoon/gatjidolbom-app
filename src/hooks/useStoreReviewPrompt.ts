import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { STORE_REVIEW_PLATFORMS } from '@/config/features';
import { dateKey } from '@/domain/kst';
import { maybeRequestReview, noteReviewBlocker, REVIEW_DELAY_MS, syncReviewDays } from '@/lib/reviewPrompt';
import { useAdConsent } from '@/store/useAdConsent';
import { useApp } from '@/store/useApp';
import { useIap } from '@/store/useIap';
import { useTabFocus } from '@/hooks/useTabFocus';
import type { CheckinLog } from '@/domain/types';

const enabled = () => Platform.OS !== 'web' && STORE_REVIEW_PLATFORMS.includes(Platform.OS);

export interface ReviewPromptApi {
  /** 완료 체크 성공 직후 호출. 2초 뒤 조건을 재판정해 OS 별점 팝업을 요청한다. */
  schedule: () => void;
  /** 완료 체크 실패 등 오류를 알린다(60초간 요청 안 함). */
  noteError: () => void;
  /** Screen 루트 터치 감지용(대기 중이면 취소). */
  onTouchStart: () => void;
}

/** 오늘 탭 전용. 마운트·로그 갱신에서는 예약하지 않고 날짜 집계만 맞춘다. */
export function useStoreReviewPrompt(logs: readonly CheckinLog[], userId: string | null | undefined, today: string, ready: boolean): ReviewPromptApi {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelled = useRef(false);
  const latest = useRef({ logs, userId, today });
  useEffect(() => { latest.current = { logs, userId, today }; });
  const focused = useTabFocus();
  const error = useApp((s) => s.error);
  const consentPhase = useAdConsent((s) => s.phase);
  const iapBusy = useIap((s) => s.busy);

  const cancel = useCallback(() => {
    cancelled.current = true;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
  }, []);

  const hasOwnToday = useCallback(() => {
    const { logs: ls, userId: u, today: t } = latest.current;
    return !!u && ls.some((l) => l.actor_user_id === u && dateKey(new Date(l.checked_at)) === t);
  }, []);

  // 날짜 집계: 오늘 로그가 보이는 동안 본인 기록 유무로 오늘 키만 맞춘다.
  useEffect(() => {
    if (!enabled() || !ready || !userId) return;
    void syncReviewDays(userId, today, hasOwnToday());
  }, [logs, userId, today, ready, hasOwnToday]);

  // 오류·동의 폼·구매 변화는 60초 동안 요청을 막고 대기 중이면 취소한다(첫 렌더는 제외).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    noteReviewBlocker();
    cancel();
  }, [error, consentPhase, iapBusy, cancel]);
  useEffect(() => { if (error) { noteReviewBlocker(); cancel(); } }, [error, cancel]);

  useEffect(() => { if (!focused) cancel(); }, [focused, cancel]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') cancel(); });
    return () => sub.remove();
  }, [cancel]);
  useEffect(() => cancel, [cancel]);

  const schedule = useCallback(() => {
    if (!enabled()) return;
    cancel();
    cancelled.current = false;
    timer.current = setTimeout(() => {
      timer.current = null;
      const { userId: u, today: t } = latest.current;
      if (cancelled.current || !u || AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      if (useIap.getState().busy || useAdConsent.getState().phase === 'gathering' || useApp.getState().error) return;
      void maybeRequestReview({ userId: u, today: t, hasOwnToday: hasOwnToday(), isCancelled: () => cancelled.current });
    }, REVIEW_DELAY_MS);
  }, [cancel, hasOwnToday]);

  const noteError = useCallback(() => { noteReviewBlocker(); cancel(); }, [cancel]);
  return { schedule, noteError, onTouchStart: cancel };
}
