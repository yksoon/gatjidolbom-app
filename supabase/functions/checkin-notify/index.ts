// checkin_logs INSERT 트리거(pg_net)가 호출. 체크인한 본인을 뺀 같은 공간 멤버에게만 "아빠가 '목욕'을 완료했어요" 푸시.
// verify_jwt=false (supabase/config.toml) -> x-notify-secret 헤더로 인증. 본문의 checkin_id 로 DB 에서 다시 조회한다(본문을 믿지 않음).
import { adminClient, isAuthorized, json, sendPush } from '../_shared/expoPush.ts';
import { planCheckinNotifications, type NotifyMember, type NotifyPrefs, type PushToken } from '../_shared/notifyLogic.ts';

declare const Deno: { serve(h: (req: Request) => Response | Promise<Response>): void };

const CATEGORY_LABEL: Record<string, string> = {
  feeding: '수유·식사', nap: '낮잠·재우기', medicine: '약·병원', outing: '외출(등·하원)', hygiene: '위생·목욕', other: '기타',
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method' });
  if (!isAuthorized(req)) return json(401, { error: 'unauthorized' });
  try {
    const body = (await req.json().catch(() => ({}))) as { checkin_id?: string };
    const id = body.checkin_id;
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return json(400, { error: 'bad request' });

    const admin = adminClient();
    const log = await admin.from('checkin_logs').select('id,space_id,actor_user_id,schedule_item_id,category,note,with_user_ids').eq('id', id).maybeSingle();
    if (log.error) throw new Error(`log ${log.error.code}`);
    if (!log.data) return json(200, { sent: 0 });
    const row = log.data as { id: string; space_id: string; actor_user_id: string; schedule_item_id: string | null; category: string; note: string | null; with_user_ids: string[] | null };

    const [members, item] = await Promise.all([
      admin.from('space_members').select('space_id,user_id,display_name').eq('space_id', row.space_id),
      row.schedule_item_id ? admin.from('schedule_items').select('title').eq('id', row.schedule_item_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    ]);
    if (members.error) throw new Error(`members ${members.error.code}`);
    const list = (members.data ?? []) as NotifyMember[];
    const actor = list.find((m) => m.user_id === row.actor_user_id);
    const withIds = (row.with_user_ids ?? []).filter((id) => list.some((m) => m.user_id === id)); // 탈퇴·추방된 id 제외
    const others = list.filter((m) => m.user_id !== row.actor_user_id).map((m) => m.user_id);
    if (others.length === 0) return json(200, { sent: 0 });

    const [prefs, tokens] = await Promise.all([
      admin.from('notification_prefs').select('user_id,schedule_enabled,schedule_lead_minutes,checkin_enabled').in('user_id', others),
      admin.from('push_tokens').select('user_id,token,locale').in('user_id', others),
    ]);
    if (prefs.error || tokens.error) throw new Error('prefs/tokens');

    const itemTitle = (item.data as { title?: string } | null)?.title;
    const messages = planCheckinNotifications({
      spaceId: row.space_id,
      actorUserId: row.actor_user_id,
      actorName: actor?.display_name ?? '',
      taskTitle: itemTitle || row.note || CATEGORY_LABEL[row.category] || '돌봄',
      members: list,
      prefs: (prefs.data ?? []) as NotifyPrefs[],
      tokens: (tokens.data ?? []) as PushToken[],
      checkinId: row.id,
      withUserIds: withIds,
      withNames: list.filter((m) => withIds.includes(m.user_id)).map((m) => m.display_name),
    });
    return json(200, await sendPush(admin, messages));
  } catch (e) {
    console.error('[checkin-notify]', e instanceof Error ? e.message : 'error');
    return json(500, { error: 'internal' });
  }
});
