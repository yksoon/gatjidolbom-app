import { t } from '@/i18n';
import { resolveTimeSlot } from './timeSlot';
import { resolveWeight } from './weights';
import type { Category, CheckinLog, SpaceMember, TaskWeight, TimeSlot } from './types';

/** 체크인 시각·카테고리로부터 time_slot 과 applied_weight 를 자동 계산한다 (일정 체크인·빠른 기록 공통). */
export function checkinMeta(
  weights: Pick<TaskWeight, 'category' | 'time_slot' | 'weight'>[],
  category: Category,
  at: Date,
): { time_slot: TimeSlot; applied_weight: number } {
  const time_slot = resolveTimeSlot(at);
  return { time_slot, applied_weight: resolveWeight(weights, category, time_slot) };
}

/** 빠른 기록: 루틴에 없던 돌봄을 2탭(버튼 -> 카테고리)으로 남긴다. 저장 시 note 에 라벨이 들어간다. */
export interface QuickLogOption {
  key: string;
  label: string;
  category: Category;
}
const quickOpt = (key: string, category: Category): QuickLogOption => ({
  key,
  category,
  get label() {
    return t(`quickLog.${key}`);
  },
});
export const QUICK_LOG_OPTIONS: QuickLogOption[] = [
  quickOpt('diaper', 'hygiene'),
  quickOpt('medicine', 'medicine'),
  quickOpt('outing', 'outing'),
  quickOpt('feeding', 'feeding'),
  quickOpt('nap', 'nap'),
  quickOpt('other', 'other'),
];

/** 빠른 기록 한 건의 저장 필드를 만든다 (schedule_item_id 는 항상 null). */
export function buildQuickLog(
  option: QuickLogOption,
  weights: Pick<TaskWeight, 'category' | 'time_slot' | 'weight'>[],
  at: Date,
) {
  return { schedule_item_id: null, category: option.category, note: option.label, ...checkinMeta(weights, option.category, at) };
}

/** 기록의 모든 참여자 = [actor, ...with] (중복 제거). with 가 없는 구데이터는 actor 만. */
export function participantsOf(log: Pick<CheckinLog, 'actor_user_id' | 'with_user_ids'>): string[] {
  return [...new Set([log.actor_user_id, ...(log.with_user_ids ?? [])])];
}

/** 완료 기록 표기용: 행위자·함께한 구성원(탈퇴 id 제외)·'엄마·아빠 함께' 문구. DoneCard·DoneWhoLine 공통. */
export function doneWho(
  log: Pick<CheckinLog, 'actor_user_id' | 'with_user_ids'>,
  members: SpaceMember[],
): { actorName: string; withMembers: SpaceMember[]; together: boolean; who: string } {
  const withMembers = (log.with_user_ids ?? []).map((id) => members.find((m) => m.user_id === id)).filter((m): m is SpaceMember => !!m);
  const together = withMembers.length > 0;
  const actorName = members.find((m) => m.user_id === log.actor_user_id)?.display_name ?? t('common.family');
  const who = together ? [actorName, ...withMembers.map((m) => m.display_name)].join('·') + t('common.togetherSuffix') : actorName;
  return { actorName, withMembers, together, who };
}
