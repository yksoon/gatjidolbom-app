/** 배너 로드 실패 후 재시도 백오프(순수). 슬롯별 세션당 최대 횟수. */
export const MAX_AD_RETRIES = 5;
export const AD_RETRY_BASE_MS = 30_000;
export const AD_RETRY_MAX_MS = 300_000;
/** 백그라운드에 이만큼 이상 있다 복귀하면 로드된 배너도 1회 새로 요청한다. */
export const AD_STALE_AFTER_BG_MS = 30 * 60_000;

/** attempt 0 -> 30s, 1 -> 60s, 2 -> 120s, 3 -> 240s, 4+ -> 300s */
export function nextAdRetryDelayMs(attempt: number): number {
  const n = Math.max(0, Math.floor(attempt));
  return Math.min(AD_RETRY_BASE_MS * 2 ** n, AD_RETRY_MAX_MS);
}
