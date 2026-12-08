import React, { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import mobileAds, { BannerAd, BannerAdSize, MaxAdContentRating } from 'react-native-google-mobile-ads';
import { AD_REQUEST_OPTIONS, bannerUnitId } from '@/config/ads';
import { useAdStatus } from '@/store/useAdStatus';
import { usePlan } from '@/store/selectors';
import { useThemedStyles, type Theme } from '@/theme';

let initialized = false;
function initAdsOnce() {
  if (initialized) return;
  initialized = true;
  // 광고는 사용자별 추적 없이(비맞춤형) 일반 등급만. ATT 는 쓰지 않는다.
  void mobileAds()
    .setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.G })
    .then(() => mobileAds().initialize())
    .catch(() => undefined);
}

/**
 * 메인 탭 화면 최하단(탭바 바로 위)의 배너 1개. free 플랜에서만 보인다 (판정은 usePlan -> utils/plan.ts).
 * 체크인 버튼과 붙지 않도록 Screen 이 스크롤 영역 밖에 두고, 위쪽 구분선과 여백을 준다.
 * 광고가 로드되기 전/실패 시에는 높이 0 이라 빈 칸이 생기지 않고, 키보드가 올라오면 숨긴다.
 */
export function BannerAdSlot() {
  const plan = usePlan();
  const styles = useThemedStyles(makeStyles);
  const [loaded, setLoaded] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  useEffect(() => {
    if (plan.showAds) {
      initAdsOnce();
      useAdStatus.getState().recordRequest();
    }
  }, [plan.showAds]);
  if (!plan.showAds) return null;
  return (
    <View
      testID="banner-ad-slot"
      accessibilityLabel="광고 영역"
      style={[styles.slot, (!loaded || keyboard) && styles.hidden]}
    >
      <BannerAd
        unitId={bannerUnitId()}
        size={BannerAdSize.BANNER}
        requestOptions={AD_REQUEST_OPTIONS}
        onAdLoaded={() => {
          console.warn('[ads] banner loaded');
          useAdStatus.getState().recordLoaded();
          setLoaded(true);
        }}
        onAdFailedToLoad={(error) => {
          useAdStatus.getState().recordFailed(error);
          setLoaded(false);
        }}
      />
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  slot: { alignItems: 'center', paddingTop: 8, paddingBottom: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.card },
  hidden: { height: 0, overflow: 'hidden', paddingTop: 0, paddingBottom: 0, borderTopWidth: 0 },
});
