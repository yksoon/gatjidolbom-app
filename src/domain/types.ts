import { lazyLabels } from '@/i18n';

export type Category = 'feeding' | 'nap' | 'medicine' | 'outing' | 'hygiene' | 'other';
export type TimeSlot = 'weekday_day' | 'weekday_evening' | 'night' | 'weekend';
export type WeightSlot = TimeSlot | 'all';
export type Reaction = 'thanks' | 'heart' | 'night_hug';
export type PlanTier = 'free' | 'paid';
export type Role = 'parent' | 'caregiver';
export type ScheduleType = 'recurring' | 'one_off';

export interface CareSpace {
  id: string;
  name: string;
  plan_tier: PlanTier;
  ads_removed: boolean;
  archive_retention_days: number;
  subscription_expires_at: string | null;
  /** 배우자 합류용 초대 코드 8자 (서버 발급). 데모 데이터에는 없을 수 있다. */
  invite_code?: string | null;
  /** 아기 이름(선택, 20자) · 생년월일/출산 예정일 'YYYY-MM-DD'. 공간 구성원끼리만 공유. */
  baby_name?: string | null;
  baby_birth_date?: string | null;
  /** 공간 시간대(IANA). 서버 기본 Asia/Seoul, 옛 서버·데모 데이터에는 없을 수 있다. */
  time_zone?: string | null;
  /** 출산 예정일(미래 날짜) 명시적 동의 시각·버전. 서버 RPC 로만 바뀐다. 없으면 미동의. */
  due_consent_at?: string | null;
  due_consent_version?: string | null;
  created_at: string;
}

export interface SpaceMember {
  id: string;
  space_id: string;
  user_id: string;
  display_name: string;
  role: Role;
  push_token: string | null;
  joined_at: string;
}

export interface TaskWeight {
  id: string;
  space_id: string;
  category: Category;
  time_slot: WeightSlot;
  weight: number;
  updated_by: string | null;
  updated_at: string;
}

export interface ScheduleItem {
  id: string;
  space_id: string;
  title: string;
  category: Category;
  schedule_type: ScheduleType;
  /** 'HH:mm' */
  scheduled_time: string;
  /** 'YYYY-MM-DD' (one_off) */
  scheduled_date: string | null;
  /** 0=일 .. 6=토 (recurring) */
  recurrence_days: number[] | null;
  /** 시간대 창(분). null/없음 = 정시. 끝 = 시작 + window_minutes (0014) */
  window_minutes?: number | null;
  is_active: boolean;
  created_at: string;
}

export interface CheckinLog {
  id: string;
  space_id: string;
  schedule_item_id: string | null;
  actor_user_id: string;
  /** 함께 완료: actor 를 제외한 공동 수행자 (구버전·Realtime null 은 [] 로 정규화) */
  with_user_ids: string[];
  category: Category;
  time_slot: TimeSlot;
  checked_at: string;
  note: string | null;
  reaction: Reaction | null;
  /** 체크인 시점의 가중치 스냅샷 (로그 배지 표시용) */
  applied_weight: number;
}

export const CATEGORIES: Category[] = ['feeding', 'nap', 'medicine', 'outing', 'hygiene', 'other'];
export const TIME_SLOTS: TimeSlot[] = ['weekday_day', 'weekday_evening', 'night', 'weekend'];

export const CATEGORY_LABEL: Record<Category, string> = lazyLabels('categories', CATEGORIES);
export const CATEGORY_EMOJI: Record<Category, string> = {
  feeding: '🍼',
  nap: '🌙',
  medicine: '💊',
  outing: '🎒',
  hygiene: '🛁',
  other: '🧸',
};
// 야간(23:00~07:00)은 요일과 무관하다.
export const SLOT_LABEL: Record<WeightSlot, string> = lazyLabels('slots', [...TIME_SLOTS, 'all'] as const);
// DB enum('thanks','heart','night_hug')은 그대로 두고 라벨만 바꿨다: heart=💛 고마워 / thanks=👏 최고 / night_hug=🌙 야간 수고했어
export const REACTIONS: Reaction[] = ['heart', 'thanks', 'night_hug'];
export const REACTION_LABEL: Record<Reaction, string> = lazyLabels('reactions', REACTIONS);
export const REACTION_EMOJI: Record<Reaction, string> = {
  heart: '💛',
  thanks: '👏',
  night_hug: '🌙',
};
