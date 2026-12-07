import { Platform } from 'react-native';

/**
 * AdMob 설정 한 곳.
 * - 실제 배너 unit ID(공개값)를 기본값으로 고정한다. EXPO_PUBLIC_ADMOB_BANNER_IOS / ANDROID 가 있으면 그 값이 우선한다.
 * - __DEV__ 와 Jest 에서는 항상 Google 공식 TEST unit ID 만 쓴다 (개발 중 실제 광고 클릭 -> 계정 정지 위험). 실제 광고는 release 빌드에서만 요청한다.
 * - AdMob App ID 는 app.json 의 react-native-google-mobile-ads 플러그인 옵션(androidAppId / iosAppId)에 실제 값이 들어 있다.
 * - 비맞춤형 전용, ATT 미사용 (NSUserTrackingUsageDescription / expo-tracking-transparency 금지).
 */
export const TEST_BANNER_UNIT_ID = 'ca-app-pub-3940256099942544/6300978111';
export const TEST_APP_ID = { ios: 'ca-app-pub-3940256099942544~1458002511', android: 'ca-app-pub-3940256099942544~3347511713' } as const;
export const PROD_BANNER_UNIT_ID = {
  ios: 'ca-app-pub-9266769830924125/4184076878',
  android: 'ca-app-pub-9266769830924125/9188991542',
} as const;

export const AD_REQUEST_OPTIONS = { requestNonPersonalizedAdsOnly: true } as const;

const IS_TEST_ENV = (typeof __DEV__ !== 'undefined' && __DEV__) || process.env.NODE_ENV === 'test' || !!process.env.JEST_WORKER_ID;

/** Expo 는 process.env.EXPO_PUBLIC_* 를 정적 치환하므로 직접 참조한다. */
export function bannerUnitId(
  os: string = Platform.OS,
  env: { ios?: string; android?: string } = {
    ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS,
    android: process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID,
  },
  testEnv: boolean = IS_TEST_ENV,
): string {
  if (testEnv) return TEST_BANNER_UNIT_ID;
  const v = os === 'ios' ? env.ios : os === 'android' ? env.android : undefined;
  if (v && v.trim()) return v.trim();
  return os === 'ios' || os === 'android' ? PROD_BANNER_UNIT_ID[os] : TEST_BANNER_UNIT_ID;
}
