import { create } from 'zustand';
import { getSupabase } from '@/lib/supabase';
import { buyPremium, iapSupported, loadProduct, restorePremium, type IapProduct } from '@/native/iap';
import { useApp } from './useApp';

export const MSG_VERIFY_FAILED = '구매를 확인하지 못했어요. 잠시 후 다시 시도해 주세요. 결제는 이미 처리됐다면 "구매 복원"을 눌러 주세요.';

/** iap-verify 호출. 서버가 JWS 를 검증하고 가족 공간을 paid 로 바꾼다. 실패하면 서버 메시지(있으면)와 함께 throw. */
export async function verifyOnServer(jws: string): Promise<void> {
  const client = getSupabase();
  if (!client) throw new Error('아직 서버가 연결되지 않았어요.');
  const { error } = await client.functions.invoke('iap-verify', { body: { jws } });
  if (!error) return;
  let message = MSG_VERIFY_FAILED;
  try {
    const body = await (error as { context?: { json?: () => Promise<{ message?: string }> } }).context?.json?.();
    if (body?.message) message = body.message;
  } catch { /* 본문 없음 */ }
  throw new Error(message);
}

interface IapState {
  supported: boolean;
  product: IapProduct | null;
  loadingProduct: boolean;
  busy: boolean;
  message: string | null;
  loadProduct(): Promise<void>;
  purchase(): Promise<void>;
  restore(): Promise<void>;
}

export const useIap = create<IapState>((set, get) => ({
  supported: iapSupported,
  product: null,
  loadingProduct: false,
  busy: false,
  message: null,
  loadProduct: async () => {
    if (!iapSupported || get().loadingProduct) return;
    set({ loadingProduct: true });
    try {
      const product = await loadProduct();
      set({ product, message: product ? null : '지금은 상품 정보를 불러올 수 없어요. 잠시 후 다시 시도해 주세요.' });
    } catch {
      set({ product: null, message: '지금은 상품 정보를 불러올 수 없어요. 잠시 후 다시 시도해 주세요.' });
    } finally {
      set({ loadingProduct: false });
    }
  },
  purchase: async () => {
    if (get().busy) return;
    set({ busy: true, message: null });
    try {
      const r = await buyPremium();
      if (r.status === 'cancelled') return set({ message: '결제를 취소했어요.' });
      if (r.status === 'pending') return set({ message: '결제 승인을 기다리고 있어요. 승인되면 자동으로 적용돼요.' });
      await verifyOnServer(r.jws);
      await r.finish();
      await useApp.getState().init();
      set({ message: '프리미엄이 적용됐어요. 고마워요!' });
    } catch (e) {
      set({ message: e instanceof Error && e.message ? e.message : '결제하지 못했어요. 다시 시도해 주세요.' });
    } finally {
      set({ busy: false });
    }
  },
  restore: async () => {
    if (get().busy) return;
    set({ busy: true, message: null });
    try {
      const owned = await restorePremium();
      if (!owned.length) return set({ message: '복원할 구매 내역이 없어요.' });
      let lastErr: Error | null = null;
      let ok = false;
      for (const o of owned) {
        try {
          await verifyOnServer(o.jws);
          await o.finish();
          ok = true;
        } catch (e) {
          lastErr = e instanceof Error ? e : new Error(MSG_VERIFY_FAILED);
        }
      }
      if (!ok) return set({ message: lastErr?.message ?? MSG_VERIFY_FAILED });
      await useApp.getState().init();
      set({ message: '구매를 복원했어요.' });
    } catch (e) {
      set({ message: e instanceof Error && e.message ? e.message : '구매를 복원하지 못했어요. 다시 시도해 주세요.' });
    } finally {
      set({ busy: false });
    }
  },
}));
