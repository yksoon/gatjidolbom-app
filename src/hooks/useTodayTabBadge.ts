import { useApp } from '@/store/useApp';
import { useBadgePref } from '@/store/useBadgePref';
import { useToday } from '@/store/useToday';
import { useNowHHmm } from '@/hooks/useNowHHmm';
import { badgeCount } from '@/domain/badge';
import type { CheckinLog, ScheduleItem } from '@/domain/types';

/**
 * 오늘 탭 뱃지 숫자(순수 함수). undefined = 숨김.
 * 설정에서 끄면(enabled=false) 숨김, 오늘 기록이 'ready'가 아니면 0, 0이면 숨김. 앱 아이콘 뱃지와 같은 badgeCount.
 */
export function todayTabBadge(p: {
  schedule: ScheduleItem[]; logs: CheckinLog[]; todayKey: string; nowHHmm: string; todayReady: boolean; enabled: boolean;
}): number | undefined {
  if (!p.enabled || !p.todayReady) return undefined;
  const n = badgeCount(p.schedule, p.logs, p.todayKey, p.nowHHmm);
  return n > 0 ? n : undefined;
}

export function useTodayTabBadge(): number | undefined {
  const schedule = useApp((s) => s.schedule);
  const logs = useApp((s) => s.logs);
  const todayKey = useToday((s) => s.todayKey);
  const todayReady = useApp((s) => s.logDays?.[todayKey] === 'ready');
  const enabled = useBadgePref((s) => s.enabled);
  const nowHHmm = useNowHHmm();
  return todayTabBadge({ schedule: schedule ?? [], logs: logs ?? [], todayKey, nowHHmm, todayReady, enabled });
}
