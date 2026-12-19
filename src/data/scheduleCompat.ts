/** 0014(window_minutes) 미적용 서버 방어: 컬럼 없음 오류인지 판별하고, 그때만 필드를 빼고 1회 재시도한다. */
export function isMissingWindowColumn(error: { message?: string | null; code?: string | null } | null | undefined): boolean {
  if (!error) return false;
  return error.code === 'PGRST204' || /window_minutes/.test(error.message ?? '');
}

interface DbResult<T> { data?: T | null; error: { message: string; code?: string | null; status?: number | null } | null }

/** run(payload) 를 실행하고, window_minutes 컬럼 없음 오류면 그 필드를 뺀 payload 로 한 번 더 실행한다. */
export async function retryWithoutWindow<T, P extends Record<string, unknown>>(
  payload: P,
  run: (p: P) => PromiseLike<DbResult<T>>,
  log: (msg: string) => void = (m) => console.warn(m),
): Promise<DbResult<T>> {
  const first = await run(payload);
  if (!('window_minutes' in payload) || !isMissingWindowColumn(first.error)) return first;
  log('[diag] schedule_items.window_minutes 컬럼이 없어 필드를 빼고 다시 저장합니다(0014 미적용)');
  const { window_minutes: _omit, ...rest } = payload;
  void _omit;
  return run(rest as unknown as P);
}
