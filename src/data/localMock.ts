import { timeSlotOf } from '@/domain/checkin';
import { PAID_RETENTION_DAYS, FREE_HISTORY_DAYS } from '@/utils/plan';
import type { CareSpace, CheckinLog, PlanTier, Reaction, Role, ScheduleItem, SpaceMember } from '@/domain/types';
import type { NewCheckin, NewSchedule, Repository, SchedulePatch, Snapshot } from './repository';
import { isFutureDate } from '@/domain/dueConsent';
import { atKey, dateKey, setSpaceTimeZone } from '@/domain/kst';
import { migrateSnapshot, SCHEMA_VERSION } from './migrate';
import { buildSeed } from './seed';

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const STORAGE_KEY = 'gatjidolbom:local-mock:v1';
let counter = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

/**
 * 로컬 데모용 저장소. 웹은 localStorage(AsyncStorage web 구현), 앱은 AsyncStorage 에 영속화한다.
 * 최초 실행 시 시드(최근 ~45일)를 자동 로드한다.
 */
export class LocalMockRepository implements Repository {
  readonly kind = 'local-mock' as const;
  private snap: Snapshot | null = null;
  constructor(private store: KeyValueStore, private nowFn: () => Date = () => new Date()) {}

  private async ensure(): Promise<Snapshot> {
    if (this.snap) return this.snap;
    const raw = await this.store.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const migrated = migrateSnapshot(JSON.parse(raw), this.nowFn().toISOString());
        if (migrated) {
          this.snap = migrated;
          await this.persist(); // 새 스키마 버전으로 저장
          return this.snap;
        }
      } catch {
        /* 손상된 데이터면 시드로 복구 */
      }
    }
    this.snap = { ...buildSeed(this.nowFn()), schemaVersion: SCHEMA_VERSION };
    await this.persist();
    return this.snap;
  }
  private async persist() {
    await this.store.setItem(STORAGE_KEY, JSON.stringify(this.snap));
  }
  private clone(): Snapshot {
    return JSON.parse(JSON.stringify(this.snap)) as Snapshot;
  }

  async load() {
    const s = await this.ensure();
    setSpaceTimeZone(s.space.time_zone);
    const today = dateKey(this.nowFn());
    const snap = this.clone();
    snap.logs = snap.logs.filter((l) => dateKey(new Date(l.checked_at)) === today);
    return snap;
  }
  async loadLogs(fromKey: string, toKeyExcl: string): Promise<CheckinLog[]> {
    const s = await this.ensure();
    setSpaceTimeZone(s.space.time_zone);
    const from = atKey(fromKey, '00:00').toISOString();
    const to = atKey(toKeyExcl, '00:00').toISOString();
    const rows = s.logs.filter((l) => l.checked_at >= from && l.checked_at < to).sort((a, b) => a.checked_at.localeCompare(b.checked_at));
    return JSON.parse(JSON.stringify(rows)) as CheckinLog[];
  }
  async loadLogDates(fromKey: string, toKeyExcl: string): Promise<string[]> {
    const rows = await this.loadLogs(fromKey, toKeyExcl);
    return [...new Set(rows.map((l) => dateKey(new Date(l.checked_at))))];
  }
  async setCurrentUser(userId: string) {
    const s = await this.ensure();
    s.currentUserId = userId;
    await this.persist();
  }
  async addSchedule(n: NewSchedule): Promise<ScheduleItem> {
    const s = await this.ensure();
    const item: ScheduleItem = { id: uid('s'), space_id: s.space.id, ...n, window_minutes: n.window_minutes ?? null, is_active: true, created_at: this.nowFn().toISOString() };
    s.schedule.push(item);
    await this.persist();
    return item;
  }
  async setScheduleActive(id: string, active: boolean) {
    const s = await this.ensure();
    const it = s.schedule.find((i) => i.id === id);
    if (it) it.is_active = active;
    await this.persist();
  }
  async updateSchedule(id: string, patch: SchedulePatch) {
    const s = await this.ensure();
    const it = s.schedule.find((i) => i.id === id);
    if (it) Object.assign(it, patch);
    await this.persist();
  }
  async deleteSchedule(id: string) {
    const s = await this.ensure();
    s.schedule = s.schedule.filter((i) => i.id !== id);
    // DB 의 on delete set null 과 동일하게 기록은 남기고 연결만 끊는다
    s.logs.forEach((l) => { if (l.schedule_item_id === id) l.schedule_item_id = null; });
    await this.persist();
  }
  async updateCheckinWith(logId: string, ids: string[]) {
    const s = await this.ensure();
    const l = s.logs.find((x) => x.id === logId);
    if (l) l.with_user_ids = [...new Set(ids)].filter((x) => x !== l.actor_user_id);
    await this.persist();
  }
  async deleteCheckin(logId: string) {
    const s = await this.ensure();
    s.logs = s.logs.filter((l) => l.id !== logId);
    await this.persist();
  }
  async updateSpaceName(name: string) {
    const s = await this.ensure();
    s.space.name = name;
    await this.persist();
  }
  async updateBaby(p: { name: string | null; birthDate: string | null }) {
    const s = await this.ensure();
    s.space.baby_name = p.name;
    if (isFutureDate(p.birthDate, dateKey(new Date())) && !s.space.due_consent_at) throw new Error('due_date_consent_required'); // 서버 트리거와 동일
    s.space.baby_birth_date = p.birthDate;
    await this.persist();
  }
  async grantDueConsent(version: string) {
    const s = await this.ensure();
    s.space.due_consent_at = new Date().toISOString();
    s.space.due_consent_version = version;
    await this.persist();
  }
  async withdrawDueConsent() {
    const s = await this.ensure();
    if (isFutureDate(s.space.baby_birth_date, dateKey(new Date()))) s.space.baby_birth_date = null;
    s.space.due_consent_at = null;
    s.space.due_consent_version = null;
    await this.persist();
  }
  async updateSpaceTimeZone(zone: string) {
    const s = await this.ensure();
    s.space.time_zone = zone;
    await this.persist();
  }
  async updateMemberName(userId: string, name: string) {
    const s = await this.ensure();
    const m = s.members.find((x) => x.user_id === userId);
    if (m) m.display_name = name;
    await this.persist();
  }
  async addCheckin(c: NewCheckin): Promise<CheckinLog> {
    const s = await this.ensure();
    const log: CheckinLog = {
      id: uid('log'), space_id: s.space.id, schedule_item_id: c.schedule_item_id, actor_user_id: c.actor_user_id,
      with_user_ids: [...new Set(c.with_user_ids ?? [])].filter((x) => x !== c.actor_user_id),
      category: c.category, time_slot: timeSlotOf(c.at), checked_at: c.at.toISOString(), note: c.note, reaction: null,
    };
    s.logs.push(log);
    await this.persist();
    return log;
  }
  async setReaction(logId: string, reaction: Reaction | null) {
    const s = await this.ensure();
    const l = s.logs.find((x) => x.id === logId);
    if (l) l.reaction = reaction;
    await this.persist();
  }
  async setPlan(tier: PlanTier): Promise<CareSpace> {
    const s = await this.ensure();
    s.space.plan_tier = tier;
    s.space.ads_removed = tier === 'paid';
    s.space.archive_retention_days = tier === 'paid' ? PAID_RETENTION_DAYS : FREE_HISTORY_DAYS;
    await this.persist();
    return { ...s.space };
  }
  async addMember(displayName: string, role: Role): Promise<SpaceMember> {
    const s = await this.ensure();
    const m: SpaceMember = {
      id: uid('m'), space_id: s.space.id, user_id: uid('user'), display_name: displayName, role, push_token: null,
      joined_at: this.nowFn().toISOString(),
    };
    s.members.push(m);
    await this.persist();
    return m;
  }
  async resetDemo() {
    this.snap = { ...buildSeed(this.nowFn()), schemaVersion: SCHEMA_VERSION };
    await this.persist();
  }
}
