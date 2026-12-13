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
  };
});

// 탭 포커스 훅은 네비게이션 컨텍스트가 없는 테스트에서 항상 포커스로 본다(전용 테스트는 jest.unmock).
jest.mock('@/hooks/useTabFocus', () => ({ useTabFocus: () => true }));
