// Expo Push API 발송 + 죽은 토큰 정리 (Deno 런타임 전용). 토큰·본문은 로그에 남기지 않는다.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { chunk, deadTokens, secretsEqual, type ExpoTicket, type PushMessage } from './notifyLogic.ts';
import { resolveServiceKey } from './keys.ts';

declare const Deno: { env: { get(k: string): string | undefined } };

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/** Edge 런타임이 기본 제공하는 환경변수만 사용한다 (새 SUPABASE_SECRET_KEYS 우선, 없으면 legacy service role env). */
export function adminClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = resolveServiceKey((k) => Deno.env.get(k));
  if (!url || !key) throw new Error('missing runtime env');
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

/** x-notify-secret 헤더를 NOTIFY_CRON_SECRET 과 비교한다. verify_jwt=false 이므로 이 검사가 유일한 인증이다. */
export function isAuthorized(req: Request): boolean {
  return secretsEqual(req.headers.get('x-notify-secret'), Deno.env.get('NOTIFY_CRON_SECRET'));
}

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** 100개씩 묶어 발송하고, DeviceNotRegistered 토큰은 push_tokens 에서 삭제한다. */
export async function sendPush(admin: SupabaseClient, messages: PushMessage[]): Promise<{ sent: number; removed: number }> {
  let sent = 0;
  const dead = new Set<string>();
  for (const batch of chunk(messages, 100)) {
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(batch),
      });
      if (!res.ok) {
        console.error('[push] expo http', res.status);
        continue;
      }
      const payload = (await res.json()) as { data?: ExpoTicket[] };
      const tickets = payload.data ?? [];
      sent += tickets.filter((t) => t.status === 'ok').length;
      for (const t of deadTokens(batch, tickets)) dead.add(t);
    } catch (e) {
      console.error('[push] expo fetch failed', e instanceof Error ? e.name : 'error');
    }
  }
  if (dead.size > 0) {
    const { error } = await admin.from('push_tokens').delete().in('token', [...dead]);
    if (error) console.error('[push] cleanup failed', error.code);
  }
  return { sent, removed: dead.size };
}
