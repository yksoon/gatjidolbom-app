import type {
  CareSpace, Category, CheckinLog, PlanTier, Reaction, Role, ScheduleItem, SpaceMember, TaskWeight, WeightSlot,
} from '@/domain/types';

export interface Snapshot {
  space: CareSpace;
  members: SpaceMember[];
  weights: TaskWeight[];
  schedule: ScheduleItem[];
  logs: CheckinLog[];
  /** 현재 로그인한 사용자 (mock 에서는 엄마/아빠 전환 가능) */
  currentUserId: string;
}

export interface NewSchedule {
  title: string;
  category: Category;
  schedule_type: 'recurring' | 'one_off';
  scheduled_time: string;
  scheduled_date: string | null;
  recurrence_days: number[] | null;
}

export interface NewCheckin {
  schedule_item_id: string | null;
  actor_user_id: string;
  category: Category;
  note: string | null;
  at: Date;
}

export interface Repository {
  readonly kind: 'supabase' | 'local-mock';
  load(): Promise<Snapshot>;
  setCurrentUser(userId: string): Promise<void>;
  addSchedule(s: NewSchedule): Promise<ScheduleItem>;
  setScheduleActive(id: string, active: boolean): Promise<void>;
  addCheckin(c: NewCheckin): Promise<CheckinLog>;
  setReaction(logId: string, reaction: Reaction | null): Promise<void>;
  setWeight(category: Category, slot: WeightSlot, weight: number, by: string): Promise<void>;
  setPlan(tier: PlanTier): Promise<CareSpace>;
  addMember(displayName: string, role: Role): Promise<SpaceMember>;
  /** 데모 데이터 초기화 (LocalMock 전용, Supabase 는 no-op) */
  resetDemo(): Promise<void>;
}
