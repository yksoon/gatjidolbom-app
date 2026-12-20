import { useCallback, useEffect, useMemo } from 'react';
import { useApp } from '@/store/useApp';
import { usePlan } from '@/store/selectors';
import { useToday } from '@/store/useToday';
import { addDaysKey, dateKey } from '@/domain/kst';
import { CATEGORY_LABEL, type CheckinLog, type ScheduleItem } from '@/domain/types';
import { canViewDay } from '@/utils/plan';

export type DayRecordsStatus = 'loading' | 'ready' | 'error' | 'offline';

export interface DayRecordItem {
  log: CheckinLog;
  title: string;
}

/** 기록 한 줄의 제목: 일정 제목 → (삭제된 일정·빠른 기록은) note → 카테고리 라벨. */
export function recordTitle(log: CheckinLog, schedule: ScheduleItem[]): string {
  const it = log.schedule_item_id ? schedule.find((i) => i.id === log.schedule_item_id) : undefined;
  return it ? it.title : log.note || CATEGORY_LABEL[log.category];
}

/** 해당 날(공간 시간대)의 완료 기록을 checked_at 오름차순으로. 합계는 항목 수뿐이다(사람별 수치 없음). */
export function dayRecordItems(logs: CheckinLog[], schedule: ScheduleItem[], key: string): DayRecordItem[] {
  return logs
    .filter((l) => dateKey(new Date(l.checked_at)) === key)
    .sort((a, b) => a.checked_at.localeCompare(b.checked_at))
    .map((log) => ({ log, title: recordTitle(log, schedule) }));
}

const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

/** 돌봄 기록 화면용: key 날짜와 직전 날(프리페치)을 지연 로딩한다. 시작일 이전·미래 날짜는 조회하지 않는다. */
export function useDayRecords(key: string): { status: DayRecordsStatus; items: DayRecordItem[]; retry: () => void } {
  const plan = usePlan();
  const todayKey = useToday((s) => s.todayKey);
  const logs = useApp((s) => s.logs);
  const schedule = useApp((s) => s.schedule);
  const state = useApp((s) => s.logDays?.[key]);
  const ensureLogDays = useApp((s) => s.ensureLogDays);
  const ready = useApp((s) => s.ready);

  const keys = useMemo(() => {
    const prev = addDaysKey(key, -1);
    return [key, ...(canViewDay(plan, prev, todayKey) ? [prev] : [])].filter((k) => canViewDay(plan, k, todayKey));
  }, [key, plan, todayKey]);
  const keysSig = keys.join(',');

  useEffect(() => {
    if (!ready || !keys.length) return;
    void ensureLogDays(keys);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysSig, ready, ensureLogDays]);

  const items = useMemo(() => dayRecordItems(logs ?? [], schedule ?? [], key), [logs, schedule, key]);
  const status: DayRecordsStatus = state === 'ready' ? 'ready' : state === 'error' ? (isOffline() ? 'offline' : 'error') : 'loading';
  const retry = useCallback(() => { void ensureLogDays(keys); }, [ensureLogDays, keys]);
  return { status, items, retry };
}
