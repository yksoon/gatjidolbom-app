/** 배너 광고 로드 결과 요약 (설정 탭 진단용). 순수 함수만 둔다. */
export interface AdStatus {
  requests: number;
  loads: number;
  failures: number;
  lastOk: number | null;
  lastError: { code: string; message: string; at: number } | null;
  /** 마지막 결과가 성공인가 (아직 결과 없으면 null) */
  lastWasOk: boolean | null;
}

export const EMPTY_AD_STATUS: AdStatus = { requests: 0, loads: 0, failures: 0, lastOk: null, lastError: null, lastWasOk: null };

const NAMES: Record<string, string> = {
  '0': '내부 오류', 'internal-error': '내부 오류',
  '1': '잘못된 요청', 'invalid-request': '잘못된 요청',
  '2': '네트워크', 'network-error': '네트워크',
  '3': 'No fill(보낼 광고 없음)', 'no-fill': 'No fill(보낼 광고 없음)',
  'app-id-missing': '앱 ID 누락', 'not-ready': '광고 준비 안 됨', 'invalid-argument': '잘못된 인수',
  'app-not-in-foreground': '앱이 전면 상태 아님', 'mediation-no-fill': 'No fill(미디에이션)',
  'request-timeout': '요청 시간 초과', 'ad-not-ready': '광고 준비 안 됨',
};

/** 'googleMobileAds/no-fill', 'googleMobileAds/error-code-no-fill', '3', 'no-fill' 모두 짧은 slug 로 */
export function adErrorSlug(code: string): string {
  return String(code).replace(/^googleMobileAds\//, '').replace(/^error-code-/, '').replace(/^.*error-code-/, '');
}

/** code 가 '3' 또는 'googleMobileAds/error-code-no-fill' 형태 모두 처리 */
export function adErrorName(code: string): string {
  const key = adErrorSlug(code);
  return NAMES[key] ?? '알 수 없음';
}

export function summarizeAdError(error: unknown): { code: string; message: string } {
  const e = (error ?? {}) as { code?: unknown; message?: unknown };
  return { code: e.code == null ? '?' : String(e.code), message: String(e.message ?? '').slice(0, 80) };
}

/** 예: `광고: 로드됨 · 3/3`, `광고: 실패 code 3 (No fill) · 0/4` */
export function formatAdStatus(s: AdStatus, showAds: boolean): string {
  if (!showAds) return '광고 없음(플랜)';
  if (s.requests === 0 && s.loads === 0 && s.failures === 0) return '광고: 요청 전';
  const ratio = `${s.loads}/${s.loads + s.failures}`;
  if (s.lastWasOk === false && s.lastError) return `광고: 실패 code ${adErrorSlug(s.lastError.code)} (${adErrorName(s.lastError.code)}) · ${ratio}`;
  if (s.lastWasOk) return `광고: 로드됨 · ${ratio}`;
  return `광고: 요청 중 · ${ratio}`;
}
