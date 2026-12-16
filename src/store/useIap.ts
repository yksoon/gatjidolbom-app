import { create } from 'zustand';
import { getSupabase } from '@/lib/supabase';
import { buyPremium, iapSupported, loadProduct, restorePremium, type IapProduct } from '@/native/iap';
import { useApp } from './useApp';
import { t } from '@/i18n';

export const msgVerifyFailed = (): string => t('iap.verifyFailed');

/** iap-verify 호출. 서버가 JWS 를 검증하고 가족 공간을 paid 로 바꾼다. 실패하면 서버 메시지(있으면)와 함께 throw. */
export async function verifyOnServer(jws: string): Promise<void> {
  const client = getSupabase();
  if (!client) throw new Error(t('auth.serverOffShort'));
  const { error } = await client.functions.invoke('iap-verify', { body: { jws } });
  if (!error) return;
  let message = msgVerifyFailed();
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
      set({ product, message: product ? null : t('iap.productUnavailable') });
    } catch {
      set({ product: null, message: t('iap.productUnavailable') });
    } finally {
      set({ loadingProduct: false });
    }
  },
  purchase: async () => {
    if (get().busy) return;
    set({ busy: true, message: null });
    try {
      const r = await buyPremium();
      if (r.status === 'cancelled') return set({ message: t('iap.canceled') });
      if (r.status === 'pending') return set({ message: t('iap.pending') });
      await verifyOnServer(r.jws);
      await r.finish();
      await useApp.getState().init();
      set({ message: t('iap.premiumOn') });
    } catch (e) {
      set({ message: e instanceof Error && e.message ? e.message : t('iap.payFailedRetry') });
    } finally {
      set({ busy: false });
    }
  },
  restore: async () => {
    if (get().busy) return;
    set({ busy: true, message: null });
    try {
      const owned = await restorePremium();
      if (!owned.length) return set({ message: t('iap.nothingToRestore') });
      let lastErr: Error | null = null;
      let ok = false;
      for (const o of owned) {
        try {
          await verifyOnServer(o.jws);
          await o.finish();
          ok = true;
        } catch (e) {
          lastErr = e instanceof Error ? e : new Error(msgVerifyFailed());
        }
      }
      if (!ok) return set({ message: lastErr?.message ?? msgVerifyFailed() });
      await useApp.getState().init();
      set({ message: t('iap.restored') });
    } catch (e) {
      set({ message: e instanceof Error && e.message ? e.message : t('iap.restoreFailed') });
    } finally {
      set({ busy: false });
    }
  },
}));
