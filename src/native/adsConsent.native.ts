import { AdsConsent, AdsConsentDebugGeography, AdsConsentPrivacyOptionsRequirementStatus } from 'react-native-google-mobile-ads';
import { NO_CONSENT, type ConsentSnapshot } from './adsConsent';

/** __DEV__ 에서만 EEA 를 흉내 낸다. 테스트 기기 ID 는 EXPO_PUBLIC_UMP_TEST_DEVICE_IDS(쉼표 구분)로 받는다. 프로덕션에는 넣지 않는다. */
function debugOptions() {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return {};
  const ids = (process.env.EXPO_PUBLIC_UMP_TEST_DEVICE_IDS ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
  return { debugGeography: AdsConsentDebugGeography.EEA, testDeviceIdentifiers: ids };
}

function toSnapshot(info: { canRequestAds: boolean; status: string; privacyOptionsRequirementStatus: string }): ConsentSnapshot {
  return {
    canRequestAds: info.canRequestAds === true,
    status: String(info.status),
    privacyOptionsRequired: info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  };
}

/** 정보 갱신 + 필요 시 동의 폼 표시(UMP). */
export async function gatherConsent(): Promise<ConsentSnapshot> {
  const info = await AdsConsent.gatherConsent(debugOptions());
  return toSnapshot(info);
}

/** 저장된 동의 정보만 읽는다(네트워크·폼 없음). 실패하면 광고 불가로 본다. */
export async function readConsent(): Promise<ConsentSnapshot> {
  try {
    return toSnapshot(await AdsConsent.getConsentInfo());
  } catch {
    return NO_CONSENT;
  }
}

/** 설정의 '광고 개인정보 옵션' 폼. */
export async function showPrivacyOptions(): Promise<ConsentSnapshot> {
  const info = await AdsConsent.showPrivacyOptionsForm();
  return toSnapshot(info);
}
