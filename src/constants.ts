import Constants from 'expo-constants';
import { t } from '@/i18n';

const extra = (Constants.expoConfig?.extra ?? {}) as { policyUrls?: Record<string, string> };

export const POLICY_URLS = {
  home: extra.policyUrls?.home ?? 'https://yksoon.github.io/gatjidolbom/',
  privacy: extra.policyUrls?.privacy ?? 'https://yksoon.github.io/gatjidolbom/privacy.html',
  terms: extra.policyUrls?.terms ?? 'https://yksoon.github.io/gatjidolbom/terms.html',
};

/** 위젯(iOS: com.yksoon.gatjidolbom.widget)과 공유하는 App Group */
export const APP_GROUP = 'group.com.yksoon.gatjidolbom';
export const bannerCopy = (): string => t('contribution.bannerCopy');
