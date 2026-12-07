import { Platform } from 'react-native';

/**
 * AdMob 설정 한 곳.
 * - 지금은 Google 공식 TEST 배너 unit ID 를 쓴다. 실제 ID 가 생기면 EAS env 에 EXPO_PUBLIC_ADMOB_BANNER_IOS / EXPO_PUBLIC_ADMOB_BANNER_ANDROID 만 넣으면 된다.
 * - AdMob App ID 는 app.json 의 react-native-google-mobile-ads 플러그인 옵션(androidAppId / iosAppId, 현재 TEST 값)에서 교체한다. (네이티브 변경 -> 새 빌드)
 * - 비맞춤형 전용, ATT 미사용 (NSUserTrackingUsageDescription / expo-tracking-transparency 금지).
 */
export const TEST_BANNER_UNIT_ID = 'ca-app-pub-3940256099942544/6300978111';
export const TEST_APP_ID = { ios: 'ca-app-pub-3940256099942544~1458002511', android: 'ca-app-pub-3940256099942544~3347511713' } as const;

export const AD_REQUEST_OPTIONS = { requestNonPersonalizedAdsOnly: true } as const;

/** Expo 는 process.env.EXPO_PUBLIC_* 를 정적 치환하므로 직접 참조한다. */
export function bannerUnitId(
  os: string = Platform.OS,
  env: { ios?: string; android?: string } = {
    ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS,
    android: process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID,
  },
): string {
  const v = os === 'ios' ? env.ios : os === 'android' ? env.android : undefined;
  return v && v.trim() ? v.trim() : TEST_BANNER_UNIT_ID;
}
