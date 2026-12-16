// 웹·미지원 플랫폼 스텁. 실제 StoreKit 연동은 iap.native.ts. (인앱결제는 iOS 만 지원한다)
import { t } from '@/i18n';
export const PREMIUM_PRODUCT_ID = 'com.yksoon.gatjidolbom.premium_lifetime';
export const iapSupported = false;

export interface IapProduct {
  id: string;
  title: string;
  /** StoreKit 이 지역·통화에 맞춰 만든 표시용 가격 (예: ₩2,000) */
  displayPrice: string;
}
export type PurchaseResult = { status: 'purchased'; jws: string; finish: () => Promise<void> } | { status: 'cancelled' } | { status: 'pending' };

export async function loadProduct(): Promise<IapProduct | null> {
  return null;
}
export async function buyPremium(): Promise<PurchaseResult> {
  throw new Error(t('iap.unsupported'));
}
/** 이미 구매한(복원 가능한) 프리미엄 거래의 JWS 목록 */
export async function restorePremium(): Promise<{ jws: string; finish: () => Promise<void> }[]> {
  return [];
}
