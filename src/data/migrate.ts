import type { CareSpace, CheckinLog, ScheduleItem, SpaceMember, TaskWeight } from '@/domain/types';
import { DEFAULT_WEIGHT_ROWS } from './defaults';
import type { Snapshot } from './repository';
import { t } from '@/i18n';

/** 로컬 저장 데이터의 스키마 버전. 올릴 때마다 migrateSnapshot 에 단계를 추가한다. */
export const SCHEMA_VERSION = 2;

/**
 * 이전 버전 저장 데이터를 안전하게 최신 형태로 보정한다. 형태가 심하게 손상되면 null(-> 시드 재생성).
 *  v1 -> v2: 투약 기본 가중치(medicine/all 1.2) 추가, 누락 필드 기본값 보정.
 */
export function migrateSnapshot(raw: unknown, nowIso: string = new Date().toISOString()): Snapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<Snapshot> & { schemaVersion?: number };
  if (!s.space || !Array.isArray(s.members) || !Array.isArray(s.logs) || !Array.isArray(s.schedule)) return null;
  const version = s.schemaVersion ?? 1;

  const space = s.space as CareSpace;
  const members: SpaceMember[] = s.members.map((m, i) => ({
    ...m,
    display_name: m.display_name?.trim() ? m.display_name : i === 0 ? t('common.mom') : i === 1 ? t('common.dad') : t('common.family'),
  }));
  const weights: TaskWeight[] = Array.isArray(s.weights) ? [...s.weights] : [];
  if (version < 2) {
    for (const d of DEFAULT_WEIGHT_ROWS) {
      if (!weights.some((w) => w.category === d.category && w.time_slot === d.time_slot)) {
        weights.push({ id: `w-mig-${d.category}-${d.time_slot}`, space_id: space.id, ...d, updated_by: null, updated_at: nowIso });
      }
    }
  }
  const schedule: ScheduleItem[] = s.schedule.map((i) => ({ ...i, is_active: i.is_active ?? true, window_minutes: i.window_minutes ?? null }));
  const logs: CheckinLog[] = s.logs.map((l) => ({ ...l, with_user_ids: l.with_user_ids ?? [], reaction: l.reaction ?? null, note: l.note ?? null, applied_weight: Number(l.applied_weight) || 1 }));
  const currentUserId = members.some((m) => m.user_id === s.currentUserId) ? (s.currentUserId as string) : (members[0]?.user_id ?? '');
  return { space, members, weights, schedule, logs, currentUserId, schemaVersion: SCHEMA_VERSION };
}
