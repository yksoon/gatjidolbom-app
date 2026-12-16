// 웹/미지원 환경용 스텁(웹에는 광고가 없다). 네이티브 구현은 adsConsent.native.ts (UMP, react-native-google-mobile-ads).
export interface ConsentSnapshot {
  canRequestAds: boolean;
  /** UMP 동의 상태(UNKNOWN|REQUIRED|NOT_REQUIRED|OBTAINED) */
  status: string;
  privacyOptionsRequired: boolean;
}

export const NO_CONSENT: ConsentSnapshot = { canRequestAds: false, status: 'UNKNOWN', privacyOptionsRequired: false };

export async function gatherConsent(): Promise<ConsentSnapshot> {
  return NO_CONSENT;
}

export async function readConsent(): Promise<ConsentSnapshot> {
  return NO_CONSENT;
}

export async function showPrivacyOptions(): Promise<ConsentSnapshot> {
  return NO_CONSENT;
}
