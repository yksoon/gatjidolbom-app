import { Linking, Platform } from 'react-native';
import { STORE_REVIEW_PLATFORMS } from '@/config/features';

const IOS_URL = 'https://apps.apple.com/app/id6843891942?action=write-review';
const ANDROID_URL = 'https://play.google.com/store/apps/details?id=com.yksoon.gatjidolbom';

/** 플랫폼별 스토어 리뷰 URL. 허용 목록 밖이거나 웹이면 null. */
export function storeReviewUrl(os: string): string | null {
  if (os === 'web' || !STORE_REVIEW_PLATFORMS.includes(os)) return null;
  if (os === 'ios') return IOS_URL;
  if (os === 'android') return ANDROID_URL;
  return null;
}

/** 스토어 리뷰 화면 열기. 성공 true, 실패 false. */
export async function openStoreReview(): Promise<boolean> {
  const url = storeReviewUrl(Platform.OS);
  if (!url) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
