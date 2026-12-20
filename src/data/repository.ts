import type { RealtimeHandlers } from './realtime';
import type {
  CareSpace, Category, CheckinLog, PlanTier, Reaction, Role, ScheduleItem, SpaceMember,
} from '@/domain/types';

/** 날짜별 기록 로딩 상태 (키 = 공간 시간대 'YYYY-MM-DD'). */
export type LogDayState = 'loading' | 'ready' | 'error';
export type LogDays = Record<string, LogDayState>;

export interface Snapshot {
  space: CareSpace;
  members: SpaceMember[];
  schedule: ScheduleItem[];
  /** 로드된 날짜들의 기록(load 직후에는 오늘 하루치). 나머지 날짜는 loadLogs 로 지연 로딩한다. */
  logs: CheckinLog[];
  /** 현재 로그인한 사용자 (mock 에서는 엄마/아빠 전환 가능) */
  currentUserId: string;
  /** LocalMock 저장 데이터 스키마 버전 (마이그레이션용) */
  schemaVersion?: number;
}

export interface NewSchedule {
  title: string;
  category: Category;
  schedule_type: 'recurring' | 'one_off';
  scheduled_time: string;
  scheduled_date: string | null;
  recurrence_days: number[] | null;
  /** 시간대 창(분). null = 정시 */
  window_minutes: number | null;
}

export type SchedulePatch = Partial<Pick<NewSchedule, 'title' | 'category' | 'scheduled_time' | 'scheduled_date' | 'recurrence_days' | 'window_minutes'>>;

export interface NewCheckin {
  schedule_item_id: string | null;
  actor_user_id: string;
  category: Category;
  note: string | null;
  /** 함께 수행한 구성원 (actor 제외, 기본 []) */
  with_user_ids?: string[];
  at: Date;
}

export interface Repository {
  readonly kind: 'supabase' | 'local-mock';
  /** 오늘(공간 시간대) 기록만 포함한 스냅샷. */
  load(): Promise<Snapshot>;
  /** [fromKey 00:00, toKeyExcl 00:00) 범위(공간 시간대) 기록, checked_at 오름차순. */
  loadLogs(fromKey: string, toKeyExcl: string): Promise<CheckinLog[]>;
  /** [fromKey, toKeyExcl) 범위(공간 시간대)에서 기록이 있는 날짜 키 목록(중복 없음, 오름차순). checked_at 만 조회한다. */
  loadLogDates(fromKey: string, toKeyExcl: string): Promise<string[]>;
  setCurrentUser(userId: string): Promise<void>;
  addSchedule(s: NewSchedule): Promise<ScheduleItem>;
  setScheduleActive(id: string, active: boolean): Promise<void>;
  updateSchedule(id: string, patch: SchedulePatch): Promise<void>;
  deleteSchedule(id: string): Promise<void>;
  addCheckin(c: NewCheckin): Promise<CheckinLog>;
  /** 함께한 사람 목록 교체 (actor 의 수정 또는 본인만 빠지기) */
  updateCheckinWith(logId: string, ids: string[]): Promise<void>;
  /** 체크인 취소(되돌리기) */
  deleteCheckin(logId: string): Promise<void>;
  updateSpaceName(name: string): Promise<void>;
  updateBaby(p: { name: string | null; birthDate: string | null }): Promise<void>;
  /** 공간 시간대 변경(소유자만, 서버 RPC). */
  updateSpaceTimeZone(zone: string): Promise<void>;
  /** 출산 예정일 명시적 동의 기록(서버 RPC). */
  grantDueConsent(version: string): Promise<void>;
  /** 동의 철회: 미래 예정일을 즉시 삭제하고 동의 기록을 지운다(서버 RPC). */
  withdrawDueConsent(): Promise<void>;
  updateMemberName(userId: string, name: string): Promise<void>;
  setReaction(logId: string, reaction: Reaction | null): Promise<void>;
  setPlan(tier: PlanTier): Promise<CareSpace>;
  addMember(displayName: string, role: Role): Promise<SpaceMember>;
  /** 데모 데이터 초기화 (LocalMock 전용, Supabase 는 no-op) */
  resetDemo(): Promise<void>;
  /** 같은 공간의 변경(배우자 체크인·리액션·일정)을 실시간으로 받는다. LocalMock 은 미지원. 반환 함수로 해제 */
  subscribe?(h: RealtimeHandlers): Promise<() => void>;
}
