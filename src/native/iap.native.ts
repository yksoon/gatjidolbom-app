// StoreKit 2 (expo-iap). 가격·표시명은 StoreKit 에서 받는다(하드코딩 금지). 서명 트랜잭션(JWS)은 서버(iap-verify)가 검증한다.
import { ErrorCode, fetchProducts, finishTransaction, getAvailablePurchases, initConnection, purchaseErrorListener, purchaseUpdatedListener, requestPurchase, restorePurchases, type Purchase } from 'expo-iap';
import { PREMIUM_PRODUCT_ID, type IapProduct, type PurchaseResult } from './iap';
import { t } from '@/i18n';

export { PREMIUM_PRODUCT_ID };
export type { IapProduct, PurchaseResult } from './iap';
export const iapSupported = true;

let connected: Promise<unknown> | null = null;
const connect = () => (connected ??= initConnection().catch((e) => { connected = null; throw e; }));

const toFinish = (purchase: Purchase) => async () => {
  await finishTransaction({ purchase, isConsumable: false });
};

export async function loadProduct(): Promise<IapProduct | null> {
  await connect();
  const list = (await fetchProducts({ skus: [PREMIUM_PRODUCT_ID], type: 'in-app' })) as { id: string; title: string; displayPrice: string }[] | null;
  const p = list?.find((x) => x.id === PREMIUM_PRODUCT_ID);
  return p ? { id: p.id, title: p.title, displayPrice: p.displayPrice } : null;
}

/** 구매 시트를 띄우고 결과를 기다린다. 취소는 { status: 'cancelled' }, 그 밖의 실패는 throw. */
export async function buyPremium(): Promise<PurchaseResult> {
  await connect();
  return new Promise<PurchaseResult>((resolve, reject) => {
    const subs: { remove(): void }[] = [];
    const done = (fn: () => void) => { subs.forEach((s) => s.remove()); fn(); };
    subs.push(
      purchaseUpdatedListener((purchase) => {
        if (purchase.productId !== PREMIUM_PRODUCT_ID) return;
        if (!purchase.purchaseToken) return done(() => reject(new Error(t('iap.noPurchaseInfo'))));
        const jws = purchase.purchaseToken;
        done(() => resolve({ status: 'purchased', jws, finish: toFinish(purchase) }));
      }),
      purchaseErrorListener((err) => {
        if (err.code === ErrorCode.UserCancelled) return done(() => resolve({ status: 'cancelled' }));
        if (err.code === ErrorCode.Pending) return done(() => resolve({ status: 'pending' }));
        done(() => reject(new Error(err.message || t('iap.payFailed'))));
      }),
    );
    requestPurchase({ request: { apple: { sku: PREMIUM_PRODUCT_ID } }, type: 'in-app' }).catch((e: unknown) => done(() => reject(e instanceof Error ? e : new Error(t('iap.payFailed')))));
  });
}

export async function restorePremium(): Promise<{ jws: string; finish: () => Promise<void> }[]> {
  await connect();
  await restorePurchases(); // App Store 와 동기화(필요하면 Apple 로그인 확인이 한 번 나온다)
  const all = await getAvailablePurchases();
  return all
    .filter((p) => p.productId === PREMIUM_PRODUCT_ID && !!p.purchaseToken)
    .map((p) => ({ jws: p.purchaseToken as string, finish: toFinish(p) }));
}
