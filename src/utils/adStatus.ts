/** 배너 광고 로드 결과 요약 (설정 탭 진단용). 순수 함수만 둔다. */
export interface AdStatus {
  requests: number;
  loads: number;
  failures: number;
  /** 이미 표시 중인 광고의 자동 갱신 실패 횟수(슬롯은 유지됨) */
  refreshFailures: number;
  lastOk: number | null;
  lastError: { code: string; message: string; at: number } | null;
  /** 마지막 결과가 성공인가 (아직 결과 없으면 null) */
  lastWasOk: boolean | null;
}

export const EMPTY_AD_STATUS: AdStatus = { requests: 0, loads: 0, failures: 0, refreshFailures: 0, lastOk: null, lastError: null, lastWasOk: null };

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

export interface AdDiagInput {
  showAds: boolean;
  initState: string;
  status: AdStatus;
  retryCount: number;
  maxRetries: number;
  platform: string;
  appVersion: string;
  runtime?: string | null;
  updateId?: string | null;
}

const INIT_LABEL: Record<string, string> = { pending: '대기 중', ready: '준비됨', timeout: '타임아웃(5초)', failed: '초기화 실패' };

const fmtTime = (t: number | null) => (t == null ? '-' : new Date(t).toLocaleTimeString('ko-KR', { hour12: false }));

/** 숨은 광고 진단 줄 목록. 광고 단위 ID·기기 식별자는 넣지 않는다. */
export function buildAdDiagLines(d: AdDiagInput): string[] {
  const e = d.status.lastError;
  return [
    `광고 사용: ${d.showAds ? '예' : '아니오(플랜)'}`,
    `SDK 초기화: ${INIT_LABEL[d.initState] ?? d.initState}`,
    `요청 ${d.status.requests}회 · 성공 ${d.status.loads}회 · 실패 ${d.status.failures}회`,
    `갱신 실패(기존 광고 유지): ${d.status.refreshFailures ?? 0}회`,
    `마지막 성공: ${fmtTime(d.status.lastOk)}`,
    `마지막 실패: ${e ? fmtTime(e.at) : '-'}`,
    `오류 코드: ${e ? e.code : '-'}`,
    `오류 메시지: ${e ? e.message || '-' : '-'}`,
    `재시도: ${d.retryCount}/${d.maxRetries}`,
    `플랫폼: ${d.platform}`,
    `앱: ${d.appVersion}`,
    `런타임: ${d.runtime ?? '-'} · 업데이트: ${d.updateId ?? '-'}`,
  ];
}
