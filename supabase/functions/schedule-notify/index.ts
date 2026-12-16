// pg_cron 이 1분마다 호출. 지금 시각이 공간 시간대(care_spaces.time_zone, 기본 Asia/Seoul)로 일정 시각에 해당하면 같은 공간 멤버 전원에게(사용자별 정시/10분 전 설정 반영) 푸시한다.
// verify_jwt=false (supabase/config.toml) -> x-notify-secret 헤더로 인증.
import { adminClient, isAuthorized, json, sendPush } from '../_shared/expoPush.ts';
import {
  logKeyString,
  planScheduleNotifications,
  type NotifyMember,
  type NotifyPrefs,
  type NotifyScheduleItem,
  type PushToken,
} from '../_shared/notifyLogic.ts';

declare const Deno: { serve(h: (req: Request) => Response | Promise<Response>): void };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method' });
  if (!isAuthorized(req)) return json(401, { error: 'unauthorized' });
  try {
    const now = new Date();
    const admin = adminClient();
    const [items, members, prefs, tokens, spaces] = await Promise.all([
      admin.from('schedule_items').select('id,space_id,title,schedule_type,scheduled_time,scheduled_date,recurrence_days,is_active').eq('is_active', true),
      admin.from('space_members').select('space_id,user_id,display_name'),
      admin.from('notification_prefs').select('user_id,schedule_enabled,schedule_lead_minutes,checkin_enabled'),
      admin.from('push_tokens').select('user_id,token,locale'),
      admin.from('care_spaces').select('id,time_zone'),
    ]);
    for (const r of [items, members, prefs, tokens, spaces]) if (r.error) throw new Error(`query ${r.error.code}`);

    const plan = planScheduleNotifications({
      now,
      items: (items.data ?? []) as NotifyScheduleItem[],
      members: (members.data ?? []) as NotifyMember[],
      prefs: (prefs.data ?? []) as NotifyPrefs[],
      tokens: (tokens.data ?? []) as PushToken[],
      timeZones: Object.fromEntries(((spaces.data ?? []) as { id: string; time_zone: string | null }[]).map((r) => [r.id, r.time_zone])),
    });
    if (plan.logs.length === 0) return json(200, { matched: 0, sent: 0 });

    // 먼저 log 를 선점(unique 충돌은 무시)하고, 이번 호출이 새로 선점한 것만 발송한다 -> 동시 실행·재시도에도 중복 없음.
    const claimed = await admin
      .from('notification_log')
      .upsert(plan.logs.map((l) => l.key), { onConflict: 'schedule_item_id,user_id,occurrence_date,kind', ignoreDuplicates: true })
      .select('schedule_item_id,user_id,occurrence_date,kind');
    if (claimed.error) throw new Error(`claim ${claimed.error.code}`);
    const won = new Set((claimed.data ?? []).map((k) => logKeyString(k as never)));
    const messages = plan.logs.filter((l) => won.has(logKeyString(l.key))).flatMap((l) => l.messages);

    const result = await sendPush(admin, messages);
    // 오래된 로그 정리(7일 보관)
    await admin.from('notification_log').delete().lt('sent_at', new Date(now.getTime() - 7 * 86400000).toISOString());
    return json(200, { matched: plan.logs.length, ...result });
  } catch (e) {
    console.error('[schedule-notify]', e instanceof Error ? e.message : 'error');
    return json(500, { error: 'internal' });
  }
});
