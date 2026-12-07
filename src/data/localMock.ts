import { resolveTimeSlot } from '@/domain/timeSlot';
import { resolveWeight } from '@/domain/weights';
import { PAID_RETENTION_DAYS, FREE_HISTORY_DAYS } from '@/utils/plan';
import type { CareSpace, CheckinLog, PlanTier, Reaction, Role, ScheduleItem, SpaceMember, WeightSlot, Category } from '@/domain/types';
import type { NewCheckin, NewSchedule, Repository, Snapshot } from './repository';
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
        this.snap = JSON.parse(raw) as Snapshot;
        return this.snap;
      } catch {
        /* 손상된 데이터면 시드로 복구 */
      }
    }
    this.snap = buildSeed(this.nowFn());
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
    await this.ensure();
    return this.clone();
  }
  async setCurrentUser(userId: string) {
    const s = await this.ensure();
    s.currentUserId = userId;
    await this.persist();
  }
  async addSchedule(n: NewSchedule): Promise<ScheduleItem> {
    const s = await this.ensure();
    const item: ScheduleItem = { id: uid('s'), space_id: s.space.id, ...n, is_active: true, created_at: this.nowFn().toISOString() };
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
  async addCheckin(c: NewCheckin): Promise<CheckinLog> {
    const s = await this.ensure();
    const slot = resolveTimeSlot(c.at);
    const log: CheckinLog = {
      id: uid('log'), space_id: s.space.id, schedule_item_id: c.schedule_item_id, actor_user_id: c.actor_user_id,
      category: c.category, time_slot: slot, checked_at: c.at.toISOString(), note: c.note, reaction: null,
      applied_weight: resolveWeight(s.weights, c.category, slot), // 스냅샷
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
  async setWeight(category: Category, slot: WeightSlot, weight: number, by: string) {
    const s = await this.ensure();
    const now = this.nowFn().toISOString();
    const row = s.weights.find((w) => w.category === category && w.time_slot === slot);
    if (row) Object.assign(row, { weight, updated_by: by, updated_at: now });
    else s.weights.push({ id: uid('w'), space_id: s.space.id, category, time_slot: slot, weight, updated_by: by, updated_at: now });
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
    this.snap = buildSeed(this.nowFn());
    await this.persist();
  }
}
