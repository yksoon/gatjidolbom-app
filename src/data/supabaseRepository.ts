import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { checkinMeta } from '@/domain/checkin';
import { PAID_RETENTION_DAYS, FREE_HISTORY_DAYS } from '@/utils/plan';
import type { CareSpace, CheckinLog, PlanTier, Reaction, ScheduleItem, SpaceMember, TaskWeight, WeightSlot, Category } from '@/domain/types';
import type { NewCheckin, NewSchedule, Repository, SchedulePatch, Snapshot } from './repository';
import { DEFAULT_WEIGHT_ROWS } from './defaults';

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

/**
 * Supabase 구현. anon 키 + 사용자 세션(auth.uid())만 사용하며 RLS 가 가족 단위 접근을 보장한다.
 * service_role 키는 사용하지 않는다.
 * 범위 메모: 초대 코드로 기존 space 에 합류하는 RPC 는 후속 마이그레이션에서 추가한다.
 */
export class SupabaseRepository implements Repository {
  readonly kind = 'supabase' as const;
  private client: SupabaseClient;
  private userId: string | null = null;
  private spaceId: string | null = null;

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    });
  }

  private async session(): Promise<string> {
    if (this.userId) return this.userId;
    const { data } = await this.client.auth.getSession();
    if (data.session) {
      this.userId = data.session.user.id;
    } else {
      const res = await this.client.auth.signInAnonymously();
      fail(res.error);
      this.userId = res.data.user!.id;
    }
    return this.userId;
  }

  private async space(): Promise<string> {
    if (this.spaceId) return this.spaceId;
    const uid = await this.session();
    const { data, error } = await this.client.from('space_members').select('space_id').eq('user_id', uid).limit(1);
    fail(error);
    if (data && data.length) {
      this.spaceId = data[0].space_id as string;
    } else {
      const res = await this.client.rpc('create_care_space', { p_name: '우리 가족', p_display_name: '나' });
      fail(res.error);
      this.spaceId = res.data as string;
      const rows = DEFAULT_WEIGHT_ROWS.map((r) => ({ ...r, space_id: this.spaceId, updated_by: uid }));
      fail((await this.client.from('task_weights').insert(rows)).error);
    }
    return this.spaceId;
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
    const [spaces, members, weights, schedule, logs] = await Promise.all([
      q<CareSpace>('care_spaces'), q<SpaceMember>('space_members', 'joined_at'), q<TaskWeight>('task_weights'),
      q<ScheduleItem>('schedule_items', 'scheduled_time'), q<CheckinLog>('checkin_logs', 'checked_at'),
    ]);
    return {
      space: spaces[0],
      members,
      weights: weights.map((w) => ({ ...w, weight: Number(w.weight) })),
      schedule: schedule.map((s) => ({ ...s, scheduled_time: String(s.scheduled_time).slice(0, 5) })),
      logs: logs.map((l) => ({ ...l, applied_weight: Number(l.applied_weight) })),
      currentUserId: uid,
    };
  }
  async setCurrentUser(): Promise<void> {
    /* 실제 계정에서는 전환하지 않는다 */
  }
  async addSchedule(n: NewSchedule): Promise<ScheduleItem> {
    const sid = await this.space();
    const { data, error } = await this.client.from('schedule_items').insert({ space_id: sid, ...n }).select().single();
    fail(error);
    return { ...(data as ScheduleItem), scheduled_time: n.scheduled_time };
  }
  async setScheduleActive(id: string, active: boolean) {
    fail((await this.client.from('schedule_items').update({ is_active: active }).eq('id', id)).error);
  }
  async updateSchedule(id: string, patch: SchedulePatch) {
    fail((await this.client.from('schedule_items').update(patch).eq('id', id)).error);
  }
  async deleteSchedule(id: string) {
    fail((await this.client.from('schedule_items').delete().eq('id', id)).error); // 기록은 on delete set null 로 유지
  }
  async deleteCheckin(logId: string) {
    fail((await this.client.from('checkin_logs').delete().eq('id', logId)).error);
  }
  async updateSpaceName(name: string) {
    const sid = await this.space();
    fail((await this.client.from('care_spaces').update({ name }).eq('id', sid)).error);
  }
  async updateMemberName(userId: string, name: string) {
    const sid = await this.space();
    fail((await this.client.from('space_members').update({ display_name: name }).eq('space_id', sid).eq('user_id', userId)).error);
  }
  async addCheckin(c: NewCheckin): Promise<CheckinLog> {
    const sid = await this.space();
    const { data: w } = await this.client.from('task_weights').select('*').eq('space_id', sid);
    const { time_slot: slot, applied_weight: applied } = checkinMeta(((w ?? []) as TaskWeight[]).map((x) => ({ ...x, weight: Number(x.weight) })), c.category, c.at);
    const { data, error } = await this.client
      .from('checkin_logs')
      .insert({
        space_id: sid, schedule_item_id: c.schedule_item_id, actor_user_id: c.actor_user_id, category: c.category,
        time_slot: slot, checked_at: c.at.toISOString(), note: c.note, applied_weight: applied,
      })
      .select()
      .single();
    fail(error);
    return { ...(data as CheckinLog), applied_weight: applied };
  }
  async setReaction(logId: string, reaction: Reaction | null) {
    fail((await this.client.from('checkin_logs').update({ reaction }).eq('id', logId)).error);
  }
  async setWeight(category: Category, slot: WeightSlot, weight: number, by: string) {
    const sid = await this.space();
    fail(
      (
        await this.client
          .from('task_weights')
          .upsert({ space_id: sid, category, time_slot: slot, weight, updated_by: by, updated_at: new Date().toISOString() }, { onConflict: 'space_id,category,time_slot' })
      ).error,
    );
  }
  async setPlan(tier: PlanTier): Promise<CareSpace> {
    // 개발자 검증용. 운영에서는 결제 검증(서버)이 plan_tier 를 갱신해야 한다.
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
    // 실제 계정은 초대 코드로 본인이 합류한다 (합류 RPC 는 후속 마이그레이션 범위).
    throw new Error('초대 코드를 공유해 상대방이 직접 합류해 주세요.');
  }
  async resetDemo() {
    /* no-op */
  }
}
