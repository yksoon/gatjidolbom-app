/**
 * 서버 세션 검증 결과 판정 (순수 함수).
 * - 'signOut': 계정이 삭제됐거나 토큰을 더 쓸 수 없음 -> 로컬 세션 정리 후 로그인으로
 * - 'retry'  : 오프라인·서버 일시 장애·토큰 만료 직후 -> 로그아웃시키지 않고 로컬 세션 유지, 다음 온라인 때 재검증
 * - 'keep'   : 세션과 무관한 오류(권한·검증 실패 등) -> 그대로 유지
 */
export type SessionVerdict = 'signOut' | 'keep' | 'retry';

export type SessionErrorLike = { message?: string | null; status?: number | null; code?: string | null; name?: string | null };

const SIGN_OUT_CODES = new Set([
  'user_not_found',
  'bad_jwt',
  'invalid_jwt',
  'session_not_found',
  'session_expired',
  'refresh_token_not_found',
  'refresh_token_already_used',
  'invalid_refresh_token',
  'user_banned',
]);
/** PostgREST: JWT 만료/무효. 자동 갱신 직전일 수 있어 즉시 로그아웃하지 않고 getUser 로 재검증한다. */
const RETRY_CODES = new Set(['PGRST301', 'PGRST303', 'jwt_expired', 'over_request_rate_limit']);

const SIGN_OUT_MESSAGE = /user from sub claim in jwt does not exist|user_not_found|invalid refresh token|refresh token not found|refresh_token_not_found|already used|auth session missing|session_not_found|bad_jwt|invalid jwt|jwt (?:is )?malformed|invalid claim/i;
const NETWORK_MESSAGE = /network request failed|failed to fetch|load failed|networkerror|timed? ?out|timeout|offline|internet connection|econnrefused|enotfound|fetch failed/i;

export function judgeSessionError(e: SessionErrorLike | null | undefined): SessionVerdict {
  if (!e) return 'keep';
  const code = e.code ?? '';
  const msg = e.message ?? '';
  const status = typeof e.status === 'number' ? e.status : null;
  if (SIGN_OUT_CODES.has(code)) return 'signOut';
  if (e.name === 'AuthSessionMissingError' || e.name === 'AuthInvalidTokenResponseError') return 'signOut';
  if (e.name === 'AuthRetryableFetchError') return 'retry';
  if (RETRY_CODES.has(code)) return 'retry';
  if (status === 401) return 'signOut';
  if (SIGN_OUT_MESSAGE.test(msg)) return 'signOut';
  // 403 은 WAF 등 앞단 차단일 수 있으므로 위의 코드·메시지로 user_not_found 를 확인한 경우만 로그아웃한다.
  if (status === 0 || (status !== null && status >= 500) || status === 429) return 'retry';
  if (NETWORK_MESSAGE.test(msg)) return 'retry';
  return 'keep';
}

/** PostgREST/RPC 오류에서 상태·코드를 보존한 Error 를 만든다 (판정에 사용). */
export function toApiError(error: SessionErrorLike, message?: string): Error & SessionErrorLike {
  const err = new Error(message ?? error.message ?? '') as Error & SessionErrorLike;
  err.code = error.code ?? null;
  err.status = error.status ?? null;
  return err;
}

// 화면/저장소 계층이 인증 저장소를 직접 import 하지 않고도 API 오류를 알릴 수 있는 통로 (순환 의존 방지).
let apiErrorHandler: ((e: unknown) => void) | null = null;
export function setApiErrorHandler(fn: ((e: unknown) => void) | null) {
  apiErrorHandler = fn;
}
export function reportApiError(e: unknown) {
  apiErrorHandler?.(e);
}
