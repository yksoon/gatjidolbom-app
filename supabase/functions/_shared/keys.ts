// Edge Function 용 API 키 선택 (순수 로직: Deno·Jest 양쪽에서 import 가능).
// 새 키(SUPABASE_SECRET_KEYS / SUPABASE_PUBLISHABLE_KEYS: {"이름":"키"} JSON)를 우선 쓰고,
// 없으면 legacy 자동 주입 env(SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY)로 폴백한다.
// 키 값은 로그에 남기지 않는다.

type EnvGet = (name: string) => string | undefined;

/** JSON 사전에서 'default' 키 우선, 없으면 첫 번째 비어있지 않은 값을 고른다. 파싱 실패/빈 값은 undefined. */
export function pickFromKeyDict(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const dict = JSON.parse(raw) as unknown;
    if (!dict || typeof dict !== 'object') return undefined;
    const rec = dict as Record<string, unknown>;
    const preferred = rec['default'];
    if (typeof preferred === 'string' && preferred) return preferred;
    for (const v of Object.values(rec)) if (typeof v === 'string' && v) return v;
  } catch {
    // 형식이 다르면 폴백
  }
  return undefined;
}

export function resolveServiceKey(get: EnvGet): string | undefined {
  return pickFromKeyDict(get('SUPABASE_SECRET_KEYS')) || get('SUPABASE_SERVICE_ROLE_KEY') || undefined;
}

export function resolvePublishableKey(get: EnvGet): string | undefined {
  return pickFromKeyDict(get('SUPABASE_PUBLISHABLE_KEYS')) || get('SUPABASE_ANON_KEY') || undefined;
}
