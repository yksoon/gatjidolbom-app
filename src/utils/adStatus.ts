import { t } from '@/i18n';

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

const NAME_KEYS: Record<string, string> = {
  '0': 'internal', 'internal-error': 'internal',
  '1': 'invalidRequest', 'invalid-request': 'invalidRequest',
  '2': 'network', 'network-error': 'network',
  '3': 'noFill', 'no-fill': 'noFill',
  'app-id-missing': 'appIdMissing', 'not-ready': 'notReady', 'invalid-argument': 'invalidArgument',
  'app-not-in-foreground': 'notForeground', 'mediation-no-fill': 'mediationNoFill',
  'request-timeout': 'timeout', 'ad-not-ready': 'notReady',
};

/** 'googleMobileAds/no-fill', 'googleMobileAds/error-code-no-fill', '3', 'no-fill' 모두 짧은 slug 로 */
export function adErrorSlug(code: string): string {
  return String(code).replace(/^googleMobileAds\//, '').replace(/^error-code-/, '').replace(/^.*error-code-/, '');
}

/** code 가 '3' 또는 'googleMobileAds/error-code-no-fill' 형태 모두 처리 */
export function adErrorName(code: string): string {
  const key = adErrorSlug(code);
  const nk = NAME_KEYS[key];
  return nk ? t(`adDiag.err_${nk}`) : t('adDiag.unknown');
}

export function summarizeAdError(error: unknown): { code: string; message: string } {
  const e = (error ?? {}) as { code?: unknown; message?: unknown };
  return { code: e.code == null ? '?' : String(e.code), message: String(e.message ?? '').slice(0, 80) };
}

/** 예: `광고: 로드됨 · 3/3`, `광고: 실패 code 3 (No fill) · 0/4` */
export function formatAdStatus(s: AdStatus, showAds: boolean): string {
  if (!showAds) return t('adDiag.noAdsPlan');
  if (s.requests === 0 && s.loads === 0 && s.failures === 0) return t('adDiag.beforeRequest');
  const ratio = `${s.loads}/${s.loads + s.failures}`;
  if (s.lastWasOk === false && s.lastError) return t('adDiag.failed', { code: adErrorSlug(s.lastError.code), name: adErrorName(s.lastError.code), ratio });
  if (s.lastWasOk) return t('adDiag.loaded', { ratio });
  return t('adDiag.requesting', { ratio });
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

const INIT_KEYS = ['pending', 'ready', 'timeout', 'failed'];
const initLabel = (v: string) => (INIT_KEYS.includes(v) ? t(`adDiag.init_${v}`) : v);

const fmtTime = (ms: number | null) => (ms == null ? '-' : new Date(ms).toLocaleTimeString(undefined, { hour12: false }));

/** 숨은 광고 진단 줄 목록. 광고 단위 ID·기기 식별자는 넣지 않는다. */
export function buildAdDiagLines(d: AdDiagInput): string[] {
  const e = d.status.lastError;
  return [
    t('adDiag.adsEnabled', { value: d.showAds ? t('adDiag.yes') : t('adDiag.noPlan') }),
    t('adDiag.sdkInit', { value: initLabel(d.initState) }),
    t('adDiag.counts', { requests: d.status.requests, loads: d.status.loads, failures: d.status.failures }),
    t('adDiag.refreshFailures', { n: d.status.refreshFailures ?? 0 }),
    t('adDiag.lastOk', { v: fmtTime(d.status.lastOk) }),
    t('adDiag.lastFail', { v: e ? fmtTime(e.at) : '-' }),
    t('adDiag.errCode', { v: e ? e.code : '-' }),
    t('adDiag.errMsg', { v: e ? e.message || '-' : '-' }),
    t('adDiag.retry', { n: d.retryCount, max: d.maxRetries }),
    t('adDiag.platform', { v: d.platform }),
    t('adDiag.app', { v: d.appVersion }),
    t('adDiag.runtime', { runtime: d.runtime ?? '-', update: d.updateId ?? '-' }),
  ];
}
