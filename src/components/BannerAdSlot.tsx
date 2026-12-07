import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { usePlan } from '@/store/selectors';
import { colors, radius } from '@/theme';

/**
 * 비침투형 배너 슬롯 (플레이스홀더). 플랜이 광고 노출 대상일 때만 렌더링한다.
 * 규칙: 체크인 버튼 주변(오늘 탭)에는 절대 배치하지 않는다. 기여도 탭 최하단 1곳에서만 사용.
 *
 * 실제 AdMob 연동 지점: react-native-google-mobile-ads 의 <BannerAd />
 *  - 비맞춤형: requestOptions={{ requestNonPersonalizedAdsOnly: true }}
 *  - ATT 미사용: NSUserTrackingUsageDescription 추가 금지, expo-tracking-transparency 설치 금지
 *  - 유닛 ID: EXPO_PUBLIC_ADMOB_BANNER_ANDROID / EXPO_PUBLIC_ADMOB_BANNER_IOS
 */
export function BannerAdSlot() {
  const plan = usePlan();
  if (!plan.showAds) return null;
  return (
    <View testID="banner-ad-slot" style={styles.slot} accessibilityLabel="광고 영역">
      <Text style={styles.tag}>광고</Text>
      <Text style={styles.text}>작은 광고가 같이돌봄을 무료로 지켜 줘요</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { height: 56, borderRadius: radius.md, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', marginTop: 8 },
  tag: { fontSize: 10, color: colors.textSoft, fontWeight: '700' },
  text: { fontSize: 12, color: colors.textSoft },
});
