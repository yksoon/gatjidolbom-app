import type { SupabaseClient } from '@supabase/supabase-js';
import { timeSlotOf } from '@/domain/checkin';
import { addDaysKey, atKey, dateKey, setSpaceTimeZone } from '@/domain/kst';
import { PAID_RETENTION_DAYS, FREE_HISTORY_DAYS } from '@/utils/plan';
import type { CareSpace, CheckinLog, PlanTier, Reaction, ScheduleItem, SpaceMember } from '@/domain/types';
import type { NewCheckin, NewSchedule, Repository, SchedulePatch, Snapshot } from './repository';
import { toApiError } from '@/lib/sessionCheck';
import { startRealtime, type RealtimeHandlers } from './realtime';
import { t } from '@/i18n';
import { mapAuthError } from '@/auth/errors';
import { retryWithoutWindow } from './scheduleCompat';

const normalizeLog = (l: CheckinLog): CheckinLog => {
  const { applied_weight: _unused, ...rest } = l as CheckinLog & { applied_weight?: unknown };
  return { ...rest, with_user_ids: rest.with_user_ids ?? [] };
};

function fail(error: { message: string; code?: string | null; status?: number | null } | null) {
  if (error) throw toApiError(error, mapAuthError(error));
}

/** 체크인 행 구성·insert (앱과 알림 '완료' 액션이 공용). */
export async function insertCheckinRow(client: SupabaseClient, sid: string, c: NewCheckin): Promise<CheckinLog> {
  const { data, error } = await client
    .from('checkin_logs')
    .insert({
      space_id: sid, schedule_item_id: c.schedule_item_id, actor_user_id: c.actor_user_id, category: c.category,
      time_slot: timeSlotOf(c.at), checked_at: c.at.toISOString(), note: c.note, // applied_weight 는 1.1.0부터 쓰지 않는다(DB default 1.00)
      with_user_ids: c.with_user_ids ?? [], // 0011 미적용 서버면 PGRST204 → 재시도 없이 오류 표시(기여 누락 방지)
    })
    .select()
    .single();
  fail(error);
  const row = data as CheckinLog;
  return normalizeLog(row);
}

/**
 * Supabase 구현. anon 키 + 사용자 세션(auth.uid())만 사용하며 RLS 가 가족 단위 접근을 보장한다.
 * service_role 키는 사용하지 않는다. 공간 생성·합류·탈퇴는 RPC(src/auth/authService.ts)로 하고,
 * 이 클래스는 이미 소속 공간이 있는 로그인 사용자의 데이터 읽기/쓰기만 담당한다.
 */
export class SupabaseRepository implements Repository {
  readonly kind = 'supabase' as const;
  private userId: string | null = null;
  private spaceId: string | null = null;

  constructor(private client: SupabaseClient) {}

  private async session(): Promise<string> {
    const { data } = await this.client.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) throw new Error(t('errors.notAuthenticated'));
    if (this.userId !== uid) {
      this.userId = uid; // 계정이 바뀌면 공간 캐시 무효화
      this.spaceId = null;
    }
    return uid;
  }

  private async space(): Promise<string> {
    const uid = await this.session();
    if (this.spaceId) return this.spaceId;
    const { data, error } = await this.client.from('space_members').select('space_id').eq('user_id', uid).limit(1);
    fail(error);
    if (!data?.length) throw new Error(t('errors.noSpace'));
    this.spaceId = data[0].space_id as string;
    return this.spaceId;
  }

  async subscribe(h: RealtimeHandlers): Promise<() => void> {
    const sid = await this.space();
    return startRealtime(this.client, sid, h);
  }

  async load(): Promise<Snapshot> {
    const uid = await this.session();
    const sid = await this.space();
    const q = async <T>(table: string, order?: string): Promise<T[]> => {
      let b = this.client.from(table).select('*').eq(table === 'care_spaces' ? 'id' : 'space_id', sid);
      if (order) b = b.order(order, { ascending: true });
      const { data, error } = await b;
      fail(error);
      return (data ?? []) as T[];
    };
    // 공간 시간대를 먼저 알아야 '오늘' 범위를 정할 수 있다.
    const spaces = await q<CareSpace>('care_spaces');
    setSpaceTimeZone(spaces[0]?.time_zone);
    const today = dateKey(new Date());
    const [members, schedule, logs] = await Promise.all([
      q<SpaceMember>('space_members', 'joined_at'), q<ScheduleItem>('schedule_items', 'scheduled_time'),
      this.loadLogs(today, addDaysKey(today, 1)),
    ]);
    return {
      space: spaces[0],
      members,
      schedule: schedule.map((s) => ({ ...s, scheduled_time: String(s.scheduled_time).slice(0, 5), window_minutes: s.window_minutes ?? null })),
      logs,
      currentUserId: uid,
    };
  }
  async loadLogs(fromKey: string, toKeyExcl: string): Promise<CheckinLog[]> {
    const sid = await this.space();
    const { data, error } = await this.client
      .from('checkin_logs').select('*').eq('space_id', sid)
      .gte('checked_at', atKey(fromKey, '00:00').toISOString()).lt('checked_at', atKey(toKeyExcl, '00:00').toISOString())
      .order('checked_at', { ascending: true });
    fail(error);
    return ((data ?? []) as CheckinLog[]).map(normalizeLog);
  }
  async loadLogDates(fromKey: string, toKeyExcl: string): Promise<string[]> {
    const sid = await this.space();
    const { data, error } = await this.client
      .from('checkin_logs').select('checked_at').eq('space_id', sid)
      .gte('checked_at', atKey(fromKey, '00:00').toISOString()).lt('checked_at', atKey(toKeyExcl, '00:00').toISOString())
      .order('checked_at', { ascending: true });
    fail(error);
    return [...new Set(((data ?? []) as { checked_at: string }[]).map((r) => dateKey(new Date(r.checked_at))))];
  }
  async setCurrentUser(): Promise<void> {
    /* 실제 계정에서는 전환하지 않는다 */
  }
  async addSchedule(n: NewSchedule): Promise<ScheduleItem> {
    const sid = await this.space();
    const { data, error } = await retryWithoutWindow({ space_id: sid, ...n }, (row) => this.client.from('schedule_items').insert(row).select().single());
    fail(error);
    const row = data as unknown as ScheduleItem;
    return { ...row, scheduled_time: n.scheduled_time, window_minutes: row.window_minutes ?? null };
  }
  async setScheduleActive(id: string, active: boolean) {
    fail((await this.client.from('schedule_items').update({ is_active: active }).eq('id', id)).error);
  }
  async updateSchedule(id: string, patch: SchedulePatch) {
    fail((await retryWithoutWindow(patch, (p) => this.client.from('schedule_items').update(p).eq('id', id))).error);
  }
  async deleteSchedule(id: string) {
    fail((await this.client.from('schedule_items').delete().eq('id', id)).error); // 기록은 on delete set null 로 유지
  }
  async updateCheckinWith(logId: string, ids: string[]) {
    fail((await this.client.from('checkin_logs').update({ with_user_ids: ids }).eq('id', logId)).error);
  }
  async deleteCheckin(logId: string) {
    fail((await this.client.from('checkin_logs').delete().eq('id', logId)).error);
  }
  async updateSpaceName(name: string) {
    const sid = await this.space();
    fail((await this.client.from('care_spaces').update({ name }).eq('id', sid)).error);
  }
  async updateBaby(p: { name: string | null; birthDate: string | null }) {
    const sid = await this.space();
    fail((await this.client.from('care_spaces').update({ baby_name: p.name, baby_birth_date: p.birthDate }).eq('id', sid)).error);
  }
  async updateSpaceTimeZone(zone: string) {
    fail((await this.client.rpc('set_space_time_zone', { p_time_zone: zone })).error);
  }
  async grantDueConsent(version: string) {
    const sid = await this.space();
    fail((await this.client.rpc('grant_due_date_consent', { p_space_id: sid, p_version: version })).error);
  }
  async withdrawDueConsent() {
    const sid = await this.space();
    fail((await this.client.rpc('withdraw_due_date_consent', { p_space_id: sid })).error);
  }
  async updateMemberName(userId: string, name: string) {
    const sid = await this.space();
    fail((await this.client.from('space_members').update({ display_name: name }).eq('space_id', sid).eq('user_id', userId)).error);
  }
  async addCheckin(c: NewCheckin): Promise<CheckinLog> {
    return insertCheckinRow(this.client, await this.space(), c);
  }
  async setReaction(logId: string, reaction: Reaction | null) {
    fail((await this.client.from('checkin_logs').update({ reaction }).eq('id', logId)).error);
  }
  async setPlan(tier: PlanTier): Promise<CareSpace> {
    // 개발자 검증용. 0008 이후 plan_tier·ads_removed·archive_retention_days 는 클라이언트 update 가 거부된다(permission denied).
    // 플랜 전환은 서버(service_role·관리 SQL·향후 결제 검증)만 가능하며, 프리뷰의 플랜 토글은 Supabase 모드에서 실패한다.
    const sid = await this.space();
    const { data, error } = await this.client
      .from('care_spaces')
      .update({
        plan_tier: tier, ads_removed: tier === 'paid',
        archive_retention_days: tier === 'paid' ? PAID_RETENTION_DAYS : FREE_HISTORY_DAYS,
      })
      .eq('id', sid)
      .select()
      .single();
    fail(error);
    return data as CareSpace;
  }
  async addMember(): Promise<SpaceMember> {
    // 실제 계정은 초대 코드로 본인이 합류한다 (join_care_space_by_code RPC).
    throw new Error(t('errors.shareInvite'));
  }
  async resetDemo() {
    /* no-op */
  }
}
