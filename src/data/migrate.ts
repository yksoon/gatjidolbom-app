import type { CareSpace, CheckinLog, ScheduleItem, SpaceMember } from '@/domain/types';
import type { Snapshot } from './repository';
import { t } from '@/i18n';

/** 로컬 저장 데이터의 스키마 버전. 올릴 때마다 migrateSnapshot 에 단계를 추가한다. */
export const SCHEMA_VERSION = 3;

/**
 * 이전 버전 저장 데이터를 안전하게 최신 형태로 보정한다. 형태가 심하게 손상되면 null(-> 시드 재생성).
 *  v1 -> v2: 누락 필드 기본값 보정. v2 -> v3: 가중치(weights)·applied_weight 제거.
 */
export function migrateSnapshot(raw: unknown, _nowIso: string = new Date().toISOString()): Snapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<Snapshot> & { schemaVersion?: number };
  if (!s.space || !Array.isArray(s.members) || !Array.isArray(s.logs) || !Array.isArray(s.schedule)) return null;

  const space = s.space as CareSpace;
  const members: SpaceMember[] = s.members.map((m, i) => ({
    ...m,
    display_name: m.display_name?.trim() ? m.display_name : i === 0 ? t('common.mom') : i === 1 ? t('common.dad') : t('common.family'),
  }));
  const schedule: ScheduleItem[] = s.schedule.map((i) => ({ ...i, is_active: i.is_active ?? true, window_minutes: i.window_minutes ?? null }));
  const logs: CheckinLog[] = s.logs.map((l) => ({ ...l, with_user_ids: l.with_user_ids ?? [], reaction: l.reaction ?? null, note: l.note ?? null }));
  logs.forEach((l) => { delete (l as { applied_weight?: unknown }).applied_weight; });
  const currentUserId = members.some((m) => m.user_id === s.currentUserId) ? (s.currentUserId as string) : (members[0]?.user_id ?? '');
  return { space, members, schedule, logs, currentUserId, schemaVersion: SCHEMA_VERSION };
}
