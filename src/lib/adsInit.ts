import { useAdStatus } from '@/store/useAdStatus';
import mobileAds, { MaxAdContentRating } from 'react-native-google-mobile-ads';

export const ADS_INIT_TIMEOUT_MS = 5000;

let pending: Promise<void> | null = null;

/**
 * 광고 SDK 초기화를 1회만 수행하고 완료(또는 실패/5초 타임아웃)까지 기다리는 단일 promise.
 * 실패·타임아웃이어도 resolve 하므로 호출 측은 이후 광고 요청을 진행한다.
 * 광고는 일반 등급만, 동의(UMP) 결과를 따른다. ATT 는 쓰지 않는다.
 */
export function ensureAdsReady(): Promise<void> {
  if (pending) return pending;
  const init = Promise.resolve()
    .then(() => mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.G }))
    .then(() => mobileAds().initialize())
    .then(() => { useAdStatus.getState().setInitState('ready'); })
    .catch(() => { useAdStatus.getState().setInitState('failed'); });
  const timeout = new Promise<void>((resolve) => {
    const t = setTimeout(() => {
      if (useAdStatus.getState().initState === 'pending') useAdStatus.getState().setInitState('timeout');
      resolve();
    }, ADS_INIT_TIMEOUT_MS);
    void init.then(() => clearTimeout(t));
  });
  pending = Promise.race([init, timeout]);
  return pending;
}

/** 테스트용 */
export function resetAdsInitForTest() {
  pending = null;
  useAdStatus.getState().setInitState('pending');
}
