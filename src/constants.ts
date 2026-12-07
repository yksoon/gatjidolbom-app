import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra ?? {}) as { policyUrls?: Record<string, string> };

export const POLICY_URLS = {
  home: extra.policyUrls?.home ?? 'https://yksoon.github.io/gatjidolbom/',
  privacy: extra.policyUrls?.privacy ?? 'https://yksoon.github.io/gatjidolbom/privacy.html',
  terms: extra.policyUrls?.terms ?? 'https://yksoon.github.io/gatjidolbom/terms.html',
};

/** 위젯(iOS: com.yksoon.gatjidolbom.widget)과 공유하는 App Group */
export const APP_GROUP = 'group.com.yksoon.gatjidolbom';
export const BANNER_COPY = '단순 횟수 비교가 아니라 시간대·카테고리·합의 가중치로 우리의 돌봄 흐름을 살펴봅니다.';
