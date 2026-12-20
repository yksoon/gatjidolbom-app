jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// 네이티브 광고 SDK / 알림 모듈은 Jest 에서 가벼운 목으로 대체한다.
jest.mock('react-native-google-mobile-ads', () => {
  const { View } = require('react-native');
  const { createElement } = require('react');
  const mobileAds = () => ({ setRequestConfiguration: () => Promise.resolve(), initialize: () => Promise.resolve([]) });
  return {
    __esModule: true,
    default: mobileAds,
    BannerAd: (props: { unitId: string; requestOptions?: unknown }) =>
      createElement(View, { testID: 'mock-banner-ad', unitId: props.unitId, requestOptions: props.requestOptions }),
    BannerAdSize: { BANNER: 'BANNER' },
    MaxAdContentRating: { G: 'G' },
    AdsConsent: {
      gatherConsent: () => Promise.resolve({ status: 'NOT_REQUIRED', canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' }),
      getConsentInfo: () => Promise.resolve({ status: 'UNKNOWN', canRequestAds: false, privacyOptionsRequirementStatus: 'UNKNOWN' }),
      showPrivacyOptionsForm: () => Promise.resolve({ status: 'OBTAINED', canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' }),
    },
    AdsConsentDebugGeography: { EEA: 'EEA' },
    AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED' },
  };
});

// 탭 포커스 훅은 네비게이션 컨텍스트가 없는 테스트에서 항상 포커스로 본다(전용 테스트는 jest.unmock).
jest.mock('@/hooks/useTabFocus', () => ({ useTabFocus: () => true }));

jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.2', nativeBuildVersion: '17' }));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  performAndroidHapticsAsync: jest.fn(() => Promise.resolve()),
  AndroidHaptics: { Confirm: 'confirm', Virtual_Key: 'virtual-key' },
}));

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false, status: 'undetermined', canAskAgain: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false, status: 'undetermined', canAskAgain: true })),
  setBadgeCountAsync: jest.fn(() => Promise.resolve(true)),
  setNotificationHandler: jest.fn(),
  setNotificationCategoryAsync: jest.fn(() => Promise.resolve([])),
  getLastNotificationResponseAsync: jest.fn(() => Promise.resolve(null)),
  clearLastNotificationResponseAsync: jest.fn(() => Promise.resolve()),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getBadgeCountAsync: jest.fn(() => Promise.resolve(0)),
  getPresentedNotificationsAsync: jest.fn(() => Promise.resolve([])),
  dismissNotificationAsync: jest.fn(() => Promise.resolve()),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  SchedulableTriggerInputTypes: { DATE: 'date' },
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'ExponentPushToken[test]' })),
  AndroidImportance: { DEFAULT: 3 },
}));

// 문구 기대값은 한국어 기준이다. 번역 테스트는 i18n 을 직접 바꿔 가며 확인한다.
import { i18n } from '@/i18n';
void i18n.changeLanguage('ko');
