import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, StyleSheet, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { AD_REQUEST_OPTIONS, bannerUnitId } from '@/config/ads';
import { useTabFocus } from '@/hooks/useTabFocus';
import { ensureAdsReady } from '@/lib/adsInit';
import { useAdConsent } from '@/store/useAdConsent';
import { useAdStatus } from '@/store/useAdStatus';
import { usePlan } from '@/store/selectors';
import { useThemedStyles, type Theme } from '@/theme';
import { AD_STALE_AFTER_BG_MS, MAX_AD_RETRIES, nextAdRetryDelayMs } from '@/utils/adRetry';
import { t } from '@/i18n';

const UNIT_ID = bannerUnitId();

interface StableBannerProps {
  onLoaded: () => void;
  onFailed: (error: unknown) => void;
}

/** 부모(화면) 리렌더로 BannerAd 가 다시 렌더되지 않도록 props 를 전부 고정한다. */
const StableBanner = memo(function StableBanner({ onLoaded, onFailed }: StableBannerProps) {
  return (
    <BannerAd
      unitId={UNIT_ID}
      size={BannerAdSize.BANNER}
      requestOptions={AD_REQUEST_OPTIONS}
      onAdLoaded={onLoaded}
      onAdFailedToLoad={onFailed}
    />
  );
});

/**
 * 메인 탭 화면 최하단(탭바 바로 위)의 배너 1개. free 플랜에서만 보인다 (판정은 usePlan -> utils/plan.ts).
 * 체크인 버튼과 붙지 않도록 Screen 이 스크롤 영역 밖에 두고, 위쪽 구분선과 여백을 준다.
 * 광고 SDK 초기화 전/로드 전/실패 시에는 높이 0 이라 빈 칸이 생기지 않고, 키보드가 올라오면 숨긴다.
 * 실패하면 포커스+앱 active 일 때만 백오프(30s~300s, 최대 5회)로 재요청한다. 탭 전환만으로는 재요청하지 않는다.
 */
function BannerAdSlotImpl() {
  const plan = usePlan();
  const showAds = plan.showAds;
  const canRequestAds = useAdConsent((s) => s.canRequestAds);
  const styles = useThemedStyles(makeStyles);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [reqKey, setReqKey] = useState(0);
  const focused = useTabFocus();
  const [active, setActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [stale, setStale] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loadedRef = useRef(false);
  const bgAtRef = useRef<number | null>(null);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { a.remove(); b.remove(); };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        const bgAt = bgAtRef.current;
        bgAtRef.current = null;
        if (bgAt != null && Date.now() - bgAt >= AD_STALE_AFTER_BG_MS && loadedRef.current) setStale(true);
        setActive(true);
      } else {
        if (bgAtRef.current == null) bgAtRef.current = Date.now();
        setActive(false);
      }
    });
    return () => sub.remove();
  }, []);

  // UMP 동의로 canRequestAds 가 true 이고 SDK 초기화 완료(또는 실패/타임아웃)된 뒤에만 첫 요청. false 면 높이 0.
  useEffect(() => {
    if (!showAds || !canRequestAds) return;
    let cancelled = false;
    void ensureAdsReady().then(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [showAds, canRequestAds]);

  useEffect(() => {
    if (showAds && ready) useAdStatus.getState().recordRequest();
  }, [showAds, ready, reqKey]);

  // 실패 후 재시도: 포커스 + active 일 때만 타이머 가동(비포커스/백그라운드면 정지, 복귀 시 재개).
  useEffect(() => {
    if (!showAds || !ready || !failed || !focused || !active || attempt >= MAX_AD_RETRIES) return;
    const delay = nextAdRetryDelayMs(attempt);
    const t = setTimeout(() => {
      console.warn(`[ads] retry attempt=${attempt + 1} delay=${delay}ms`);
      setAttempt(attempt + 1);
      useAdStatus.getState().recordRetry(attempt + 1);
      setFailed(false);
      setReqKey((k) => k + 1);
    }, delay);
    return () => clearTimeout(t);
  }, [showAds, ready, failed, focused, active, attempt]);

  // 30분 이상 백그라운드 후 복귀: 포커스된 슬롯이 1회만 새로 요청.
  useEffect(() => {
    if (!stale || !focused || !active) return;
    const t = setTimeout(() => {
      console.warn('[ads] reload after-bg');
      setStale(false);
      loadedRef.current = false;
      setLoaded(false);
      setFailed(false);
      setReqKey((k) => k + 1);
    }, 0);
    return () => clearTimeout(t);
  }, [stale, focused, active]);

  const onLoaded = useCallback(() => {
    console.warn('[ads] banner loaded');
    useAdStatus.getState().recordLoaded();
    setAttempt(0);
    loadedRef.current = true;
    setFailed(false);
    setLoaded(true);
  }, []);
  const onFailed = useCallback((error: unknown) => {
    // 이미 로드된 인스턴스의 자동 갱신 실패: 기록만 하고 기존 광고·슬롯 유지(재시도 없음).
    if (loadedRef.current) {
      useAdStatus.getState().recordRefreshFailed(error);
      return;
    }
    useAdStatus.getState().recordFailed(error);
    loadedRef.current = false;
    setLoaded(false);
    setFailed(true);
  }, []);

  if (!showAds) return null;
  return (
    <View
      testID="banner-ad-slot"
      accessibilityLabel={t('common.adArea')}
      style={[styles.slot, (!ready || !canRequestAds || !loaded || keyboard) && styles.hidden]}
    >
      {ready && canRequestAds ? <StableBanner key={reqKey} onLoaded={onLoaded} onFailed={onFailed} /> : null}
    </View>
  );
}

export const BannerAdSlot = memo(BannerAdSlotImpl);

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  slot: { alignItems: 'center', paddingTop: 8, paddingBottom: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.card },
  hidden: { height: 0, overflow: 'hidden', paddingTop: 0, paddingBottom: 0, borderTopWidth: 0 },
});
